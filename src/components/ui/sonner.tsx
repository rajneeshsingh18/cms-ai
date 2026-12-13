"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

/**
 * Toast container for the admin area.
 *
 * The app has a single light theme, so the `next-themes` dependency the
 * shadcn template pulls in was dropped; pass `theme` explicitly if a dark
 * mode is added later.
 */
const Toaster = ({ ...props }: ToasterProps): React.JSX.Element => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
