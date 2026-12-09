import { useEffect, useState } from 'react';
import { computeEventStatus, type IjtemaEventDTO } from '@ijtema/shared';

export function useLiveEventStatus(event: IjtemaEventDTO) {
  const [status, setStatus] = useState(() =>
    computeEventStatus({
      startDateTime: event.startDateTime,
      endDateTime: event.endDateTime,
      overrideStatus: event.overrideStatus,
      schedules: event.schedules,
    }),
  );

  useEffect(() => {
    const recompute = () => {
      setStatus(
        computeEventStatus({
          startDateTime: event.startDateTime,
          endDateTime: event.endDateTime,
          overrideStatus: event.overrideStatus,
          schedules: event.schedules,
        }),
      );
    };
    recompute();
    const timer = window.setInterval(recompute, 30_000);
    return () => window.clearInterval(timer);
  }, [event.startDateTime, event.endDateTime, event.overrideStatus, event.schedules]);

  return status;
}

export function EventCountdown({
  event,
  className = '',
}: {
  event: IjtemaEventDTO;
  className?: string;
}) {
  const live = useLiveEventStatus(event);
  return (
    <span className={`font-semibold text-[#064E3B] ${className}`}>
      {live.countdownLabel}
    </span>
  );
}
