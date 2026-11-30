/** "08:30" or "08:30:00" -> minutes since midnight (510). */
export function minutesOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * True when an appointment starting at `startTime` and lasting `durationMinutes` fits entirely
 * inside the professional's hours for that day (from `workStart` to `workEnd`). It may end
 * exactly when the work day ends. Appointments that would cross midnight never fit, since work
 * days end on the same day they start.
 */
export function fitsWorkHours(
  startTime: string,
  durationMinutes: number,
  workStart: string,
  workEnd: string,
): boolean {
  const start = minutesOfDay(startTime);
  return start >= minutesOfDay(workStart) && start + durationMinutes <= minutesOfDay(workEnd);
}
