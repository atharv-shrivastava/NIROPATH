import { NextResponse } from "next/server";
import { getStore } from "@/lib/store";
import type { BookingRecord } from "@/lib/types";

export async function GET() {
  const store = getStore();
  return NextResponse.json({ bookings: store.bookings });
}

export async function POST(request: Request) {
  const store = getStore();
  const body = (await request.json()) as {
    providerId: string;
    providerName: string;
    service: string;
    slot: string;
    feeEstimate: number;
    cancellationTerms: string;
  };

  if (!body.providerId || !body.slot) {
    return NextResponse.json(
      {
        code: "BOOKING_VALIDATION_FAILED",
        message: "Provider and verified slot are required.",
        retriable: false,
        traceId: `tr_${Date.now()}`,
      },
      { status: 400 }
    );
  }

  const actingUser = store.session.actingOnBehalfOf
    ? `${store.session.userName} (Caregiver)`
    : store.session.userName;

  const forPatient = store.session.actingOnBehalfOf?.patientName ?? store.session.userName;

  const booking: BookingRecord = {
    bookingReference: `BK-${Math.floor(100000 + Math.random() * 900000)}`,
    providerId: body.providerId,
    providerName: body.providerName,
    service: body.service,
    slot: body.slot,
    feeEstimate: body.feeEstimate,
    cancellationTerms: body.cancellationTerms,
    status: "confirmed",
    createdAt: new Date().toISOString(),
    bookedBy: actingUser,
    forPatient,
  };

  store.bookings.unshift(booking);
  return NextResponse.json({ booking }, { status: 201 });
}

export async function PATCH(request: Request) {
  const store = getStore();
  const body = (await request.json()) as { bookingReference: string; status: "cancelled" };
  const found = store.bookings.find((b) => b.bookingReference === body.bookingReference);
  if (!found) {
    return NextResponse.json(
      { code: "BOOKING_NOT_FOUND", message: "Booking not found.", retriable: false, traceId: `tr_${Date.now()}` },
      { status: 404 }
    );
  }
  found.status = body.status;
  return NextResponse.json({ booking: found });
}
