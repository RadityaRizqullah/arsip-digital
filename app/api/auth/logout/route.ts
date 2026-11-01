import { NextResponse } from "next/server"
import pool from "@/lib/db"
import { COOKIE } from "@/lib/auth"
export async function POST(req: Request) { const token=req.headers.get("cookie")?.match(/earsip_session=([^;]+)/)?.[1]; if(token) await pool.query("DELETE FROM sessions WHERE token=$1",[token]); const r=NextResponse.json({success:true}); r.cookies.delete(COOKIE); return r }
