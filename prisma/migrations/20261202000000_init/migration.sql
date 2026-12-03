CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "Role" AS ENUM ('ADMIN', 'BARBER');
CREATE TYPE "Service" AS ENUM ('HAIR', 'BEARD', 'COMBO');
CREATE TYPE "AppointmentStatus" AS ENUM ('CONFIRMED', 'CANCELED', 'COMPLETED', 'NO_SHOW');
CREATE TYPE "Origin" AS ENUM ('ONLINE', 'MANUAL');

CREATE TABLE "Barber" (
    "id" TEXT PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "nickname" TEXT NOT NULL UNIQUE,
    "address" TEXT,
    "dayOff" INTEGER CHECK ("dayOff" BETWEEN 1 AND 7),
    "priceHair" INTEGER CHECK ("priceHair" >= 0),
    "priceBeard" INTEGER CHECK ("priceBeard" >= 0),
    "priceCombo" INTEGER CHECK ("priceCombo" >= 0),
    "priceShampoo" INTEGER CHECK ("priceShampoo" >= 0)
);
CREATE TABLE "WeeklySlot" (
    "id" TEXT PRIMARY KEY,
    "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "weekday" INTEGER NOT NULL CHECK ("weekday" BETWEEN 1 AND 7),
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    CHECK (0 <= "startMinute" AND "startMinute" < "endMinute" AND "endMinute" <= 1440),
    CONSTRAINT "WeeklySlot_no_overlap" EXCLUDE USING gist ("barberId" WITH =, "weekday" WITH =, int4range("startMinute", "endMinute", '[)') WITH &&)
);
CREATE TABLE "WeeklyPause" (
    "id" TEXT PRIMARY KEY,
    "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "weekday" INTEGER NOT NULL CHECK ("weekday" BETWEEN 1 AND 7),
    "startMinute" INTEGER NOT NULL,
    "endMinute" INTEGER NOT NULL,
    CHECK (0 <= "startMinute" AND "startMinute" < "endMinute" AND "endMinute" <= 1440)
);
CREATE TABLE "Absence" (
    "id" TEXT PRIMARY KEY,
    "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    CHECK ("startDate" <= "endDate")
);
CREATE TABLE "PhoneIdentity" (
    "id" TEXT PRIMARY KEY,
    "number" TEXT NOT NULL UNIQUE
);
CREATE TABLE "Contact" (
    "id" TEXT PRIMARY KEY,
    "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "phoneId" TEXT NOT NULL REFERENCES "PhoneIdentity"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    CONSTRAINT "Contact_barberId_phoneId_key" UNIQUE ("barberId", "phoneId"),
    CONSTRAINT "Contact_id_barberId_phoneId_key" UNIQUE ("id", "barberId", "phoneId")
);
CREATE TABLE "Appointment" (
    "id" TEXT PRIMARY KEY,
    "barberId" TEXT NOT NULL REFERENCES "Barber"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "phoneId" TEXT NOT NULL REFERENCES "PhoneIdentity"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "contactId" TEXT NOT NULL,
    "start" TIMESTAMPTZ(3) NOT NULL,
    "end" TIMESTAMPTZ(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'CONFIRMED',
    "service" "Service" NOT NULL,
    "shampoo" BOOLEAN NOT NULL,
    "price" INTEGER NOT NULL CHECK ("price" >= 0),
    "origin" "Origin" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ("start" < "end"),
    FOREIGN KEY ("contactId", "barberId", "phoneId") REFERENCES "Contact"("id", "barberId", "phoneId") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Appointment_no_overlap" EXCLUDE USING gist ("barberId" WITH =, tstzrange("start", "end", '[)') WITH &&) WHERE ("status" = 'CONFIRMED')
);
CREATE TABLE "GuestAccess" (
    "appointmentId" TEXT PRIMARY KEY REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "browserHash" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL UNIQUE,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE "StaffAccount" (
    "id" TEXT PRIMARY KEY,
    "nickname" TEXT NOT NULL UNIQUE,
    "codeHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "barberId" TEXT UNIQUE REFERENCES "Barber"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CHECK (("role" = 'BARBER') = ("barberId" IS NOT NULL))
);
CREATE TABLE "StaffSession" (
    "tokenHash" TEXT PRIMARY KEY,
    "accountId" TEXT NOT NULL REFERENCES "StaffAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TABLE "RateLimit" (
    "key" TEXT PRIMARY KEY,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL
);

CREATE INDEX "WeeklySlot_barberId_weekday_idx" ON "WeeklySlot"("barberId", "weekday");
CREATE INDEX "WeeklyPause_barberId_weekday_idx" ON "WeeklyPause"("barberId", "weekday");
CREATE INDEX "Absence_barberId_startDate_idx" ON "Absence"("barberId", "startDate");
CREATE INDEX "Appointment_barberId_start_idx" ON "Appointment"("barberId", "start");
CREATE INDEX "Appointment_phoneId_status_end_idx" ON "Appointment"("phoneId", "status", "end");
CREATE INDEX "Appointment_contactId_idx" ON "Appointment"("contactId");
CREATE INDEX "GuestAccess_browserHash_expiresAt_idx" ON "GuestAccess"("browserHash", "expiresAt");
CREATE INDEX "StaffSession_accountId_idx" ON "StaffSession"("accountId");
CREATE INDEX "StaffSession_expiresAt_idx" ON "StaffSession"("expiresAt");
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");
