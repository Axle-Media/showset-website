"use client";
import {useEffect} from "react";
import {mountAnalytics} from "@/lib/showset-analytics";
export default function ShowsetAnalytics(){
 useEffect(()=>mountAnalytics(),[]);
 return null;
}
