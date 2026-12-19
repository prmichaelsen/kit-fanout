import type { ReactNode } from "react";
import { useHexFan } from "./useHexFan";
import type { HexFanApi, HexFanOptions, TriggerProps } from "./types";

export interface HexFanProps<T> extends HexFanOptions<T> {
  /** Renders the trigger. Spread `props` on the element that opens the fan. */
  trigger: (props: TriggerProps, fan: HexFanApi<T>) => ReactNode;
}

/** One trigger and its fan. For several triggers, use useHexFan. */
export function HexFan<T = unknown>({ trigger, ...options }: HexFanProps<T>) {
  const fan = useHexFan<T>(options);
  return (
    <>
      {trigger(fan.getTriggerProps(), fan)}
      {fan.element}
    </>
  );
}
