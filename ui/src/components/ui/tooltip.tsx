import * as React from "react"
import { cn } from "cn"
import {
  Tooltip as TooltipRoot,
  TooltipArrow as TooltipArrowPrimitive,
  TooltipContent as TooltipContentPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@ui-sdk/react/tooltip"

const TooltipDelayContext = React.createContext<number | undefined>(undefined)

function TooltipProvider({
  delayDuration = 0,
  children,
}: {
  delayDuration?: number
  children?: React.ReactNode
}) {
  return (
    <TooltipDelayContext.Provider value={delayDuration}>
      {children}
    </TooltipDelayContext.Provider>
  )
}

function Tooltip({ delay, ...props }: React.ComponentProps<typeof TooltipRoot>) {
  const providedDelay = React.useContext(TooltipDelayContext)
  return <TooltipRoot delay={delay ?? providedDelay} {...props} />
}

function TooltipTrigger({
  asChild = false,
  children,
  ...props
}: React.ComponentProps<typeof TooltipTriggerPrimitive> & {
  asChild?: boolean
}) {
  const render = asChild && React.isValidElement(children) ? children : undefined
  return (
    <TooltipTriggerPrimitive data-slot="tooltip-trigger" render={render} {...props}>
      {render ? undefined : children}
    </TooltipTriggerPrimitive>
  )
}

function TooltipContent({
  className,
  sideOffset = 0,
  hidden,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof TooltipContentPrimitive>,
  "className" | "children"
> & {
  className?: string
  children?: React.ReactNode
}) {
  return (
    <TooltipContentPrimitive
      data-slot="tooltip-content"
      sideOffset={sideOffset}
      className={cn(
        "z-50 inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        hidden && "hidden",
        className
      )}
      {...props}
    >
      {children}
      <TooltipArrowPrimitive className="z-50 size-2.5 rotate-45 rounded-[2px] bg-foreground fill-foreground data-[side=bottom]:bottom-full data-[side=bottom]:translate-y-[calc(50%_+_2px)] data-[side=left]:left-full data-[side=left]:translate-x-[calc(-50%_-_2px)] data-[side=right]:right-full data-[side=right]:translate-x-[calc(50%_+_2px)] data-[side=top]:top-full data-[side=top]:translate-y-[calc(-50%_-_2px)]" />
    </TooltipContentPrimitive>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
