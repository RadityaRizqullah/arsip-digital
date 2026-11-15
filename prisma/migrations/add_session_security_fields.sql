-- Add security fields to sessions table
-- Migration: add_session_security_fields
-- Date: 2026-11-15

-- Add ipAddress column (nullable with default for existing rows)
ALTER TABLE "sessions" 
ADD COLUMN IF NOT EXISTS "ipAddress" TEXT NOT NULL DEFAULT '-';

-- Add createdAt column (nullable with default for existing rows)
ALTER TABLE "sessions" 
ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
