import * as React from "react"
import { cn } from "cn"
import {
  Select as SelectRoot,
  SelectContent as SelectContentPrimitive,
  SelectGroup as SelectGroupPrimitive,
  SelectGroupLabel as SelectGroupLabelPrimitive,
  SelectItem as SelectItemPrimitive,
  SelectItemIndicator as SelectItemIndicatorPrimitive,
  SelectScrollDownArrow as SelectScrollDownArrowPrimitive,
  SelectScrollUpArrow as SelectScrollUpArrowPrimitive,
  SelectSeparator as SelectSeparatorPrimitive,
  SelectTrigger as SelectTriggerPrimitive,
  SelectValue as SelectValuePrimitive,
  type SelectSharedOptions,
} from "@ui-sdk/react/select"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react"

type WithStringClassName<Props> = Omit<Props, "className"> & {
  className?: string
}

function toSelectValue(value: string | undefined) {
  if (value === undefined) return undefined
  return value === "" ? null : value
}

function Select({
  value,
  defaultValue,
  onValueChange,
  ...props
}: SelectSharedOptions<string> & {
  children?: React.ReactNode
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
}) {
  return (
    <SelectRoot<string>
      value={toSelectValue(value)}
      defaultValue={toSelectValue(defaultValue)}
      onValueChange={(next) => onValueChange?.(next ?? "")}
      {...props}
    />
  )
}

function SelectGroup({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof SelectGroupPrimitive>>) {
  return (
    <SelectGroupPrimitive
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  )
}

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectValuePrimitive>) {
  return <SelectValuePrimitive data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: WithStringClassName<
  Omit<React.ComponentProps<typeof SelectTriggerPrimitive>, "children">
> & {
  children?: React.ReactNode
  size?: "sm" | "default"
}) {
  return (
    <SelectTriggerPrimitive
      data-slot="select-trigger"
      data-size={size}
      className={cn(
        "flex w-fit items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
    </SelectTriggerPrimitive>
  )
}

function SelectContent({
  className,
  children,
  position = "item-aligned",
  align = "center",
  ...props
}: WithStringClassName<
  Omit<React.ComponentProps<typeof SelectContentPrimitive>, "children">
> & {
  children?: React.ReactNode
  position?: "item-aligned" | "popper"
}) {
  return (
    <SelectContentPrimitive
      data-slot="select-content"
      data-align-trigger={position === "item-aligned"}
      className={cn(
        "relative z-50 max-h-(--available-height) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        "data-[presentation=popover]:w-max data-[presentation=popover]:max-w-(--available-width) data-[presentation=popover]:min-w-[min(max(var(--anchor-width),9rem),var(--available-width))]",
        position === "popper" && "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        className
      )}
      alignItemWithTrigger={position === "item-aligned"}
      align={align}
      {...props}
    >
      <SelectScrollUpButton />
      <div
        data-position={position}
        className={cn(
          "data-[position=popper]:h-(--anchor-height) data-[position=popper]:w-full data-[position=popper]:min-w-(--anchor-width)",
          position === "popper" && ""
        )}
      >
        {children}
      </div>
      <SelectScrollDownButton />
    </SelectContentPrimitive>
  )
}

function SelectLabel({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof SelectGroupLabelPrimitive>>) {
  return (
    <SelectGroupLabelPrimitive
      data-slot="select-label"
      className={cn("px-1.5 py-1 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  ...props
}: WithStringClassName<
  Omit<React.ComponentProps<typeof SelectItemPrimitive>, "children">
> & {
  children?: React.ReactNode
}) {
  return (
    <SelectItemPrimitive
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        <SelectItemIndicatorPrimitive>
          <CheckIcon className="pointer-events-none" />
        </SelectItemIndicatorPrimitive>
      </span>
      <span>{children}</span>
    </SelectItemPrimitive>
  )
}

function SelectSeparator({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof SelectSeparatorPrimitive>>) {
  return (
    <SelectSeparatorPrimitive
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof SelectScrollUpArrowPrimitive>>) {
  return (
    <SelectScrollUpArrowPrimitive
      data-slot="select-scroll-up-button"
      className={cn(
        "sticky top-0 z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronUpIcon
      />
    </SelectScrollUpArrowPrimitive>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: WithStringClassName<React.ComponentProps<typeof SelectScrollDownArrowPrimitive>>) {
  return (
    <SelectScrollDownArrowPrimitive
      data-slot="select-scroll-down-button"
      className={cn(
        "sticky bottom-0 z-10 flex cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronDownIcon
      />
    </SelectScrollDownArrowPrimitive>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
