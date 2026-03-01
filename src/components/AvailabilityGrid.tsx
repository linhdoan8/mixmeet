"use client";

import { clsx } from "clsx";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_INDICES = [1, 2, 3, 4, 5, 6, 0]; // Mon=1 ... Sun=0

interface TimeSlot {
  label: string;
  startHour: number;
  endHour: number;
}

const TIME_SLOTS: TimeSlot[] = [
  { label: "Morning", startHour: 8, endHour: 12 },
  { label: "Afternoon", startHour: 12, endHour: 17 },
  { label: "Evening", startHour: 17, endHour: 21 },
  { label: "Night", startHour: 21, endHour: 24 },
];

export interface AvailabilitySlot {
  day: number;
  startHour: number;
  endHour: number;
}

interface AvailabilityGridProps {
  selected: AvailabilitySlot[];
  onToggle: (slot: AvailabilitySlot) => void;
}

function isSlotSelected(
  slot: { day: number; startHour: number; endHour: number },
  selected: AvailabilitySlot[]
): boolean {
  return selected.some(
    (s) =>
      s.day === slot.day &&
      s.startHour === slot.startHour &&
      s.endHour === slot.endHour
  );
}

export default function AvailabilityGrid({
  selected,
  onToggle,
}: AvailabilityGridProps) {
  return (
    <div className="overflow-x-auto -mx-1">
      <div className="min-w-[320px]">
        {/* Header row */}
        <div className="grid grid-cols-8 gap-1 mb-1">
          <div className="text-[10px] text-slate-500 text-right pr-1" />
          {DAYS.map((day) => (
            <div
              key={day}
              className="text-[10px] text-slate-400 text-center font-medium py-1"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Time rows */}
        {TIME_SLOTS.map((timeSlot) => (
          <div key={timeSlot.label} className="grid grid-cols-8 gap-1 mb-1">
            <div className="text-[10px] text-slate-500 text-right pr-1 flex items-center justify-end">
              {timeSlot.label}
            </div>
            {DAY_INDICES.map((dayIdx) => {
              const slot: AvailabilitySlot = {
                day: dayIdx,
                startHour: timeSlot.startHour,
                endHour: timeSlot.endHour,
              };
              const active = isSlotSelected(slot, selected);
              return (
                <button
                  key={`${dayIdx}-${timeSlot.startHour}`}
                  type="button"
                  onClick={() => onToggle(slot)}
                  className={clsx(
                    "tap-target h-10 rounded-lg border transition-all text-[10px] font-medium",
                    active
                      ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                      : "bg-slate-900 border-slate-700/50 text-slate-600 hover:border-slate-600"
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
