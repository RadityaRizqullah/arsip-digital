import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import pool, { ensureSchema } from "@/lib/db"
import { audit, COOKIE, passwordHash } from "@/lib/auth"

export async function POST(req: NextRequest) {
  try {
    await ensureSchema()
    const { identifier, password, rememberMe } = await req.json()
    if (!identifier?.trim() || !password) return NextResponse.json({ success:false,error:"Identitas dan kata sandi wajib diisi." },{status:400})
    const { rows } = await pool.query(`SELECT id,name,identifier,role,password_hash FROM users WHERE identifier=$1 AND active=true`,[identifier.trim()])
    const user=rows[0]
    if (!user || user.password_hash !== await passwordHash(password)) return NextResponse.json({success:false,error:"Identitas atau kata sandi tidak valid."},{status:401})
    await pool.query(`UPDATE users SET last_login = NOW() WHERE id = $1`, [user.id])
    const token=crypto.randomBytes(32).toString("hex"), expiresAt=new Date(Date.now()+(rememberMe ? 30 : 1)*24*60*60*1000)
    await pool.query(`INSERT INTO sessions(token,"userId","expiresAt") VALUES($1,$2,$3)`,[token,user.id,expiresAt])
    await audit(user,"login","Autentikasi Pengguna","Sistem E-Arsip","Login berhasil",req)
    const response=NextResponse.json({success:true,user:{id:user.id,name:user.name,role:user.role}})
    response.cookies.set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",expires:expiresAt,path:"/"})
    return response
  } catch { return NextResponse.json({success:false,error:"Gagal memproses login."},{status:500}) }
}
