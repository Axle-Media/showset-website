// Contact behaviour is lifecycle-owned and never claims delivery without a real endpoint.
// On the xneelo public domain, POST to the dedicated PHP mail endpoint.
// On Vercel/editor previews the existing mailto draft is retained.
const configuredEndpoint = process.env.NEXT_PUBLIC_SHOWSET_CONTACT_ENDPOINT || '';
export function mountContactExperience(host, options = {}) {
  const form = host.querySelector('#contact-form');
  const status = host.querySelector('#form-result');
  if (!form || !status) return () => {};
  const submit = form.querySelector('.contact-submit');
  const endpoint = (() => {
    const configured = configuredEndpoint.trim();
    const publicDomain = ['showset.co.za','www.showset.co.za']
      .includes(window.location.hostname.toLowerCase());
    const target = configured || (publicDomain ? '/api/contact.php' : '');
    if (!target) return '';
    try {
      const parsed = new URL(target, window.location.href);
      return parsed.protocol === 'https:' || (parsed.origin === window.location.origin &&
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')) ? parsed.href : '';
    } catch { return ''; }
  })();
  if (endpoint) {
    if (submit) submit.innerHTML = 'Send the idea <span aria-hidden="true">↗</span>';
  }
  const controller = new AbortController();
  let submitting=false, started=false, retryPayload='', retryKey='';
  const onStart=()=>{if(options.editor||started)return;started=true;document.dispatchEvent(new CustomEvent('showset:form-start'))};
  const get = name => String(new FormData(form).get(name) || '').trim();
  const read = () => ({
    name: get('name'), email: get('email'), type: get('type'),
    message: get('message'), company: get('company'), date: get('date'),
    budget: get('budget'), website: get('website')
  });
  const recipient = () => {
    const link = host.querySelector('[data-footer-email]');
    const href = link?.getAttribute('href') || 'mailto:hello@showset.co.za';
    const address = href.replace(/^mailto:/i, '').split('?')[0];
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? address : 'hello@showset.co.za';
  };
  const mailBody = p => [
    'Hello Showset,','',
    'I would like to start a conversation about a project.','',
    'Name: ' + p.name,
    'Email: ' + p.email,
    ...(p.company ? ['Company / organisation: ' + p.company] : []),
    ...(p.type ? ['What we are making: ' + p.type] : []),
    ...(p.date ? ['Timing: ' + p.date] : []),
    ...(p.budget ? ['Budget: ' + p.budget] : []),
    '','The idea:','',p.message
  ].join('\n');
  const onSubmit = async event => {
    event.preventDefault();
    if (options.editor) {
      status.textContent = 'This is a Studio preview. No message has been sent.';
      return;
    }
    if (submitting || !form.reportValidity()) return;
    const payload = read();
    if (payload.website) {
      // Honeypot is only one safeguard; a configured server must validate and rate-limit.
      status.textContent = 'Please contact us by email if you need assistance.';
      return;
    }
    if (endpoint) {
      submitting=true;
      const serialized=JSON.stringify(payload);
      if(serialized!==retryPayload||!retryKey){retryPayload=serialized;retryKey=globalThis.crypto?.randomUUID?.()||'';}
      const requestController=new AbortController();
      const stopRequest=()=>requestController.abort();
      controller.signal.addEventListener('abort',stopRequest,{once:true});
      const timeout=setTimeout(stopRequest,20000);
      form.setAttribute('aria-busy','true');
      if (submit) { submit.disabled = true; submit.setAttribute('aria-busy', 'true'); }
      status.textContent = 'Sending your message...';
      try {
        const response = await fetch(endpoint, {
          method:'POST',headers:{'Content-Type':'application/json',...(retryKey?{'Idempotency-Key':retryKey}:{})},
          credentials:'omit',signal:requestController.signal,
          body:serialized
        });
        let receipt;
        try { receipt = await response.json(); } catch { receipt = null; }
        if (!response.ok || receipt?.ok !== true || receipt?.code !== 'accepted_for_delivery') {
          if (response.status === 429) {
            status.textContent = 'Too many enquiries were submitted recently. Please try again later or email us directly.';
            return;
          }
          throw new Error('SMTP acceptance not confirmed');
        }
        status.textContent = 'Your enquiry has been submitted. We will be in touch.';
        document.dispatchEvent(new CustomEvent('showset:lead-accepted'));
        retryPayload='';retryKey='';started=false;
        form.reset();
        // Restore both custom dropdown labels and selected-option states.
        ['#project-type','#project-budget'].forEach(selector=>{
          form.querySelector(selector)?.dispatchEvent(new Event('change',{bubbles:true}));
        });
      } catch(error) {
        if (!controller.signal.aborted) status.textContent = 'That did not go through. Please email us directly using the contact details below.';
      } finally {
        clearTimeout(timeout);controller.signal.removeEventListener('abort',stopRequest);
        submitting=false;form.removeAttribute('aria-busy');
        if (submit) { submit.disabled = false; submit.removeAttribute('aria-busy'); }
      }
      return;
    }
    const subject = 'A new idea for Showset';
    const href = 'mailto:' + recipient() + '?subject=' +
      encodeURIComponent(subject) + '&body=' + encodeURIComponent(mailBody(payload));
    status.replaceChildren();
    status.append(document.createTextNode('Your email draft is ready. Please review it and press Send in your email app. Nothing has been submitted through this website. '));
    const link = document.createElement('a');
    link.href = href;
    link.textContent = 'Open the prepared email';
    link.className = 'contact-draft-link';
    status.append(link);
    // Invoke a mail handler from the user's original submit gesture.
    link.click();
  };
  form.addEventListener('input',onStart);
  form.addEventListener('submit', onSubmit);
  return () => { controller.abort(); form.removeEventListener('input',onStart); form.removeEventListener('submit', onSubmit); };
}
