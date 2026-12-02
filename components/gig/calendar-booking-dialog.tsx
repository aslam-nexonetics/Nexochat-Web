"use client";

import * as React from "react";
import { useRouter, useParams } from "next/navigation";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Check,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  MapPin,
  Home,
  ShieldCheck,
  Loader2,
  AlertCircle,
  MoreVertical,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { gigApi, GigBookingError } from "@/lib/api/gig";
import { GigProvider, GigTimeSlot, GigDayAvailability } from "@/lib/types/gig";
import { useAuthStore } from "@/lib/store/auth-store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface CalendarBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  provider: GigProvider | null;
  defaultCity?: string;
  defaultArea?: string;
  initialServiceTitle?: string;
  chatRoomId?: number | string;
  botId?: number;
  botSessionId?: string;
  bookingSource?: string;
  earliestAvailableDate?: string;
  earliestAvailableSlotId?: string;
  prefilledPrice?: number;
  onBookingSuccess?: () => void;
  onViewAppointments?: () => void;
}

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarBookingDialog({
  open,
  onOpenChange,
  provider,
  defaultCity,
  defaultArea,
  initialServiceTitle,
  chatRoomId,
  botId,
  botSessionId,
  bookingSource,
  earliestAvailableDate,
  earliestAvailableSlotId,
  prefilledPrice,
  onBookingSuccess,
  onViewAppointments,
}: CalendarBookingDialogProps) {
  const router = useRouter();
  const params = useParams();
  const workspaceSlug = (params?.workspace as string) || "gig";
  const { user } = useAuthStore();

  const [step, setStep] = React.useState<"select" | "confirmed">("select");
  const [displayedMonth, setDisplayedMonth] = React.useState<Date>(() => {
    if (earliestAvailableDate) {
      const d = new Date(earliestAvailableDate);
      if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const [selectedDate, setSelectedDate] = React.useState<Date>(() => {
    if (earliestAvailableDate) {
      const d = new Date(earliestAvailableDate);
      if (!isNaN(d.getTime())) return d;
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (now.getHours() < 17) {
      return today;
    }
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (tomorrow.getDay() === 0) {
      tomorrow.setDate(tomorrow.getDate() + 1);
    }
    return tomorrow;
  });

  const [slots, setSlots] = React.useState<GigTimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = React.useState<string | null>(null);
  const [monthAvailability, setMonthAvailability] = React.useState<GigDayAvailability[]>([]);
  const [isLoadingMonth, setIsLoadingMonth] = React.useState(false);
  const [isLoadingSlots, setIsLoadingSlots] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [conflictMessage, setConflictMessage] = React.useState<string | null>(null);
  const [suggestedSlots, setSuggestedSlots] = React.useState<string[]>([]);

  const [serviceTitle, setServiceTitle] = React.useState(
    initialServiceTitle || (provider ? `${provider.specialization} Service` : "Deep Cleaning")
  );
  const [address, setAddress] = React.useState(
    [defaultArea || provider?.area, defaultCity || provider?.city].filter(Boolean).join(", ")
  );

  // Reset step whenever dialog opens or provider changes
  React.useEffect(() => {
    if (open) {
      setStep("select");
      setErrorMsg(null);
      setConflictMessage(null);
      setSuggestedSlots([]);
      if (initialServiceTitle) {
        setServiceTitle(initialServiceTitle);
      } else if (provider) {
        setServiceTitle(`${provider.specialization} Service`);
      }
      setAddress([defaultArea || provider?.area, defaultCity || provider?.city].filter(Boolean).join(", "));
    }
  }, [open, provider, initialServiceTitle, defaultArea, defaultCity]);

  // Load monthly calendar availability
  const loadMonthAvailability = React.useCallback(
    async (m: Date) => {
      if (!provider) return;
      setIsLoadingMonth(true);
      const year = m.getFullYear();
      const month = String(m.getMonth() + 1).padStart(2, "0");
      try {
        const days = await gigApi.fetchProviderMonthlyAvailability(provider.id, `${year}-${month}`);
        setMonthAvailability(days);
      } catch (e) {
        console.warn("Failed to load month availability:", e);
      } finally {
        setIsLoadingMonth(false);
      }
    },
    [provider]
  );

  React.useEffect(() => {
    if (open && provider) {
      loadMonthAvailability(displayedMonth);
    }
  }, [open, provider, displayedMonth, loadMonthAvailability]);

  // Load available time slots when date changes or dialog opens
  const formatDateForApi = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const loadSlots = React.useCallback(
    async (d: Date) => {
      if (!provider) return;
      setIsLoadingSlots(true);
      setErrorMsg(null);
      const dateStr = formatDateForApi(d);

      try {
        const fetchedSlots = await gigApi.fetchProviderSlots(provider.id, dateStr);
        setSlots(fetchedSlots);
        const matchEarliest = earliestAvailableSlotId
          ? fetchedSlots.find((s) => s.slotId === earliestAvailableSlotId || s.displayText.includes(earliestAvailableSlotId))
          : null;
        const firstAvail = matchEarliest && matchEarliest.isAvailable ? matchEarliest : fetchedSlots.find((s) => s.isAvailable);

        if (firstAvail && (!selectedSlot || !fetchedSlots.some((s) => s.displayText === selectedSlot && s.isAvailable))) {
          setSelectedSlot(firstAvail.displayText);
        } else if (!firstAvail) {
          setSelectedSlot(null);
        }
      } catch (err: any) {
        console.warn("Failed to load slots:", err);
      } finally {
        setIsLoadingSlots(false);
      }
    },
    [provider, selectedSlot, earliestAvailableSlotId]
  );

  React.useEffect(() => {
    if (open && provider) {
      loadSlots(selectedDate);
    }
  }, [open, provider, selectedDate, loadSlots]);

  // Month navigation
  const prevMonth = () => {
    const now = new Date();
    const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const prev = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() - 1, 1);
    if (prev.getTime() < currentMonth.getTime()) return;
    setDisplayedMonth(prev);
  };

  const nextMonth = () => {
    setDisplayedMonth(new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 1));
  };

  const selectDay = (date: Date) => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (date.getTime() < today.getTime()) return;
    setSelectedDate(date);
  };

  const handleConfirm = async () => {
    if (!provider || !selectedSlot) {
      toast.error("Please select an available time slot");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setConflictMessage(null);
    setSuggestedSlots([]);
    const dateStr = formatDateForApi(selectedDate);
    const slotObj = slots.find((s) => s.displayText === selectedSlot || s.slotId === selectedSlot);
    const slotId = slotObj?.slotId || selectedSlot.replace(/\s+/g, "");

    try {
      const booked = await gigApi.bookAppointment({
        providerId: provider.id,
        serviceTitle: serviceTitle || `${provider.specialization} Appointment`,
        category: provider.specialization,
        description: `Scheduled appointment with ${provider.fullName || provider.firstName}`,
        address: address || `${provider.area}, ${provider.city}`,
        city: defaultCity || provider.city,
        area: defaultArea || provider.area,
        scheduledDate: dateStr,
        scheduledTimeSlot: selectedSlot,
        slotId: slotId,
        clientTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        chatRoomId: chatRoomId,
        botId: botId,
        botSessionId: botSessionId,
        bookingSource: bookingSource || (chatRoomId ? "ai_bot" : "provider_profile"),
        timingMode: "client_proposed",
        estimatedBudget: prefilledPrice,
        clientName: user?.fullName || user?.username || "Client",
        clientPhone: user?.phone || "+91 99999 99999",
        providerName: provider.fullName || `${provider.firstName} ${provider.lastName}`,
        providerSpecialization: provider.specialization,
        providerAvatarUrl: provider.avatarUrl || undefined,
        providerUserId: provider.userId,
      });

      if (booked) {
        toast.success("Appointment successfully booked!");
        onBookingSuccess?.call(null);
        setStep("confirmed");
      }
    } catch (err: any) {
      if (err instanceof GigBookingError || err.errorCode === "SLOT_ALREADY_BOOKED" || err.suggestedSlots) {
        setConflictMessage(err.message || "That slot was just booked! Here are suggested alternatives:");
        if (err.suggestedSlots && err.suggestedSlots.length > 0) {
          setSuggestedSlots(err.suggestedSlots);
        }
        loadSlots(selectedDate);
      } else {
        setErrorMsg(err.message || "Failed to confirm appointment. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!provider) return null;

  // Calendar calculations
  const monthYearLabel = displayedMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const firstDayIndex = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth(),
    1
  ).getDay();

  const daysInCurrentMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() + 1,
    0
  ).getDate();

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const formattedSelectedDateHeader = selectedDate.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    weekday: "short",
  });

  const formattedConfirmationDate = selectedDate.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const providerDisplayName = provider.fullName || `${provider.firstName} ${provider.lastName}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md md:max-w-lg bg-white border border-slate-200 p-0 rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header Bar matching Reference UI */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center overflow-hidden font-bold text-sm text-blue-600">
                {provider.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={provider.avatarUrl}
                    alt={providerDisplayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  provider.avatarText || provider.firstName[0] || "P"
                )}
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 text-sm sm:text-base leading-tight">
                  {providerDisplayName}
                </span>
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              </div>
              <span className="text-xs font-semibold text-blue-600 block leading-tight">
                {provider.specialization}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 pr-6">
            <button
              type="button"
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {step === "select" ? (
            <>
              {/* Screen 2: Book Your Appointment Title Section */}
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 shadow-2xs">
                  <CalendarIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base sm:text-lg text-slate-900 tracking-tight">
                    Book Your Appointment
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Choose a date and time for your service
                  </p>
                </div>
              </div>

              {/* Month Navigation & Days Grid Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs">
                {/* Navigation: < Month Year > */}
                <div className="flex items-center justify-between pb-3 mb-2">
                  <button
                    type="button"
                    onClick={prevMonth}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm sm:text-base">
                      {monthYearLabel}
                    </span>
                    {isLoadingMonth && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="p-1 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {/* Weekday Labels: Sun Mon Tue Wed Thu Fri Sat */}
                <div className="grid grid-cols-7 gap-1 text-center mb-2">
                  {DAYS_OF_WEEK.map((day) => (
                    <span
                      key={day}
                      className="text-[11px] font-semibold text-slate-400 py-1"
                    >
                      {day}
                    </span>
                  ))}
                </div>

                {/* Calendar Days Matrix */}
                <div className="grid grid-cols-7 gap-1.5 text-center">
                  {Array.from({ length: firstDayIndex }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-9 w-9" />
                  ))}

                  {Array.from({ length: daysInCurrentMonth }).map((_, i) => {
                    const dayNum = i + 1;
                    const cellDate = new Date(
                      displayedMonth.getFullYear(),
                      displayedMonth.getMonth(),
                      dayNum
                    );
                    const cellDateStr = formatDateForApi(cellDate);
                    const isPast = cellDate.getTime() < today.getTime();
                    const isSunday = cellDate.getDay() === 0;

                    const dayAvail = monthAvailability.find((d) => d.date === cellDateStr);
                    const isDayOff = dayAvail
                      ? (dayAvail.status === "day_off" || dayAvail.status === "off_day" || !dayAvail.isWorkingDay)
                      : isSunday;
                    const isFullyBooked = dayAvail?.status === "fully_booked" || (dayAvail && dayAvail.availableSlotsCount === 0 && dayAvail.isWorkingDay);
                    const isDisabled = isPast || isDayOff || isFullyBooked;

                    const isSelected =
                      cellDate.getFullYear() === selectedDate.getFullYear() &&
                      cellDate.getMonth() === selectedDate.getMonth() &&
                      cellDate.getDate() === selectedDate.getDate();

                    return (
                      <button
                        key={`day-${dayNum}`}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => selectDay(cellDate)}
                        title={isFullyBooked ? "Fully booked" : isDayOff ? "Day off" : isPast ? "Past date" : undefined}
                        className={cn(
                          "h-9 w-9 mx-auto rounded-full text-xs font-semibold flex items-center justify-center transition-all cursor-pointer relative",
                          isSelected
                            ? "bg-blue-600 text-white font-bold shadow-md scale-105"
                            : isPast
                            ? "text-slate-300 cursor-not-allowed"
                            : isFullyBooked
                            ? "text-amber-700 bg-amber-50/60 line-through cursor-not-allowed"
                            : isDayOff
                            ? "text-slate-300 bg-slate-50 cursor-not-allowed"
                            : "text-slate-800 hover:bg-blue-50 hover:text-blue-600"
                        )}
                      >
                        {dayNum}
                        {isFullyBooked && (
                          <span className="absolute bottom-1 w-1 h-1 rounded-full bg-amber-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Slots Section */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="font-bold text-slate-900 text-sm">
                    Available Time Slots – {formattedSelectedDateHeader}
                  </span>
                </div>

                {isLoadingSlots ? (
                  <div className="h-28 flex items-center justify-center border border-slate-100 rounded-2xl bg-slate-50">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  </div>
                ) : slots.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
                    {selectedDate.getDay() === 0
                      ? `${providerDisplayName} is off on Sundays. Please pick another date.`
                      : "No slots available on this day. Please pick another date."}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {slots.map((slot) => {
                      const isSelected = selectedSlot === slot.displayText;
                      const isAvail = slot.isAvailable;

                      return (
                        <button
                          key={slot.slotId}
                          type="button"
                          disabled={!isAvail}
                          onClick={() => isAvail && setSelectedSlot(slot.displayText)}
                          className={cn(
                            "py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                            isSelected
                              ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                              : isAvail
                              ? "bg-white border-slate-200 text-slate-800 hover:border-blue-400 hover:bg-blue-50/50"
                              : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                          )}
                        >
                          <span>{slot.displayText}</span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {conflictMessage && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{conflictMessage}</span>
                    </div>
                    {suggestedSlots.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {suggestedSlots.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              setSelectedSlot(s);
                              setConflictMessage(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-slate-800 hover:bg-amber-100 transition-colors shadow-2xs"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Confirm Booking Gradient Button matching Screen 2 */}
              <Button
                type="button"
                disabled={!selectedSlot || isSubmitting}
                onClick={handleConfirm}
                className={cn(
                  "w-full h-12 rounded-xl text-white font-bold text-sm sm:text-base gap-2 shadow-md transition-all cursor-pointer",
                  selectedSlot && !isSubmitting
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.99]"
                    : "bg-slate-200 text-slate-400 cursor-not-allowed"
                )}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Booking...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm Booking</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </>
          ) : (
            /* ─────────────────────────────────────────────────────────────────── */
            /* SCREEN 3: APPOINTMENT CONFIRMED! (CELEBRATION VIEW)                */
            /* ─────────────────────────────────────────────────────────────────── */
            <div className="py-2 text-center space-y-6">
              {/* Graphic Icon matching Screen 3 */}
              <div className="relative inline-block mx-auto pt-2">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-blue-50 border border-blue-100 flex items-center justify-center shadow-inner relative">
                  <CalendarIcon className="w-10 h-10 sm:w-12 sm:h-12 text-blue-600" />
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 border-2 border-white flex items-center justify-center text-white shadow-md">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </div>
                </div>
                <Sparkles className="w-5 h-5 text-amber-400 absolute -top-1 -right-2 animate-bounce" />
                <Sparkles className="w-4 h-4 text-blue-400 absolute top-4 -left-3" />
              </div>

              <div>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Appointment Confirmed!
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xs mx-auto">
                  Your {provider.specialization.toLowerCase()} appointment is booked successfully.
                </p>
              </div>

              {/* Summary Card matching Screen 3 */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 text-left divide-y divide-slate-200/80">
                <div className="flex items-center justify-between pb-3">
                  <div className="flex items-center gap-2.5 text-slate-500 text-xs sm:text-sm font-medium">
                    <CalendarIcon className="w-4 h-4 text-blue-600" />
                    <span>Date</span>
                  </div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm">
                    {formattedConfirmationDate}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-2.5 text-slate-500 text-xs sm:text-sm font-medium">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span>Time</span>
                  </div>
                  <span className="font-bold text-slate-900 text-xs sm:text-sm">
                    {selectedSlot}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-3">
                  <div className="flex items-center gap-2.5 text-slate-500 text-xs sm:text-sm font-medium">
                    <Home className="w-4 h-4 text-blue-600" />
                    <span>Service</span>
                  </div>
                  <span className="font-bold text-blue-600 text-xs sm:text-sm">
                    {provider.specialization}
                  </span>
                </div>
              </div>

              {/* Notice Banner */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center gap-2.5 text-emerald-800 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>You&apos;ll receive a confirmation message shortly.</span>
              </div>

              {/* View Appointments Gradient CTA Button */}
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  if (onViewAppointments) {
                    onViewAppointments();
                  } else {
                    router.push(`/workspace/${workspaceSlug}/appointments`);
                  }
                }}
                className="w-full h-12 rounded-xl text-white font-bold text-sm sm:text-base gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md cursor-pointer"
              >
                <span>View My Appointments</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
