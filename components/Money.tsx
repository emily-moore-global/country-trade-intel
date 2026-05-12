import { formatUsd, formatUsdExact } from "@/lib/utils/cn";
import type { HTMLAttributes } from "react";

interface Props extends HTMLAttributes<HTMLSpanElement> {
  value: number;
}

/**
 * Renders a USD value in compact form ($1.70T) and always sets a `title`
 * attribute with the digit-for-digit value so hovering reveals the precise
 * figure for verification.
 */
export function Money({ value, ...rest }: Props) {
  return (
    <span title={formatUsdExact(value)} {...rest}>
      {formatUsd(value)}
    </span>
  );
}
