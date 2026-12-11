import * as React from "react"
import * as CommandPrimitive from "@ui-sdk/react/command"
import type { SearchFilter } from "@ui-sdk/react/command"
import { cn } from "cn"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InputGroup,
  InputGroupAddon,
} from "@/components/ui/input-group"
import { SearchIcon, CheckIcon } from "lucide-react"

type SearchListener = ((search: string) => void) | undefined

type CommandSearchContextValue = {
  label: string | undefined
  syncSearch: (search: string) => void
  listenToSearch: (listener: SearchListener) => void
}

const CommandSearchContext =
  React.createContext<CommandSearchContextValue | null>(null)

type CommandFilter = (
  value: string,
  search: string,
  keywords?: string[]
) => number

type CommandProps = Omit<
  React.ComponentProps<typeof CommandPrimitive.Command>,
  | "className"
  | "filter"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "loop"
  | "query"
  | "defaultQuery"
  | "onQueryChange"
> & {
  className?: string
  label?: string
  shouldFilter?: boolean
  filter?: CommandFilter
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  loop?: boolean
}

function searchFilter(
  shouldFilter: boolean,
  filter: CommandFilter | undefined
): SearchFilter<string> {
  if (!shouldFilter) return false
  if (!filter) return "fuzzy"
  return (item, search) => filter(item.value, search, item.keywords)
}

function Command({
  className,
  label,
  shouldFilter = true,
  filter,
  value,
  defaultValue,
  onValueChange,
  loop = false,
  ...props
}: CommandProps) {
  const [search, setSearch] = React.useState("")
  const searchListener = React.useRef<SearchListener>(undefined)
  const searchContext = React.useMemo<CommandSearchContextValue>(
    () => ({
      label,
      syncSearch: setSearch,
      listenToSearch: (listener) => {
        searchListener.current = listener
      },
    }),
    [label]
  )
  const primitiveFilter = React.useMemo(
    () => searchFilter(shouldFilter, filter),
    [shouldFilter, filter]
  )

  return (
    <CommandSearchContext.Provider value={searchContext}>
      <CommandPrimitive.Command
        data-slot="command"
        className={cn(
          "flex size-full flex-col overflow-hidden rounded-xl! bg-popover p-1 text-popover-foreground",
          className
        )}
        filter={primitiveFilter}
        value={value}
        defaultValue={defaultValue}
        onValueChange={
          onValueChange ? (next) => onValueChange(next ?? "") : undefined
        }
        loop={loop}
        query={search}
        onQueryChange={(next) => {
          setSearch(next)
          searchListener.current?.(next)
        }}
        {...props}
      />
    </CommandSearchContext.Provider>
  )
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = false,
  ...props
}: React.ComponentProps<typeof Dialog> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
}) {
  return (
    <Dialog {...props}>
      <DialogContent
        className={cn(
          "top-1/3 translate-y-0 overflow-hidden rounded-xl! p-0",
          className
        )}
        showCloseButton={showCloseButton}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

type CommandInputProps = Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandInput>,
  "className" | "value" | "defaultValue" | "onChange" | "type" | "render"
> & {
  className?: string
  value?: string
  onValueChange?: (search: string) => void
}

function useSearchBinding(
  value: string | undefined,
  onValueChange: SearchListener
) {
  const search = React.useContext(CommandSearchContext)

  React.useLayoutEffect(() => {
    if (search && value !== undefined) search.syncSearch(value)
  }, [search, value])

  React.useLayoutEffect(() => {
    if (!search) return
    search.listenToSearch(onValueChange)
    return () => search.listenToSearch(undefined)
  }, [search, onValueChange])

  return search
}

function CommandInput({
  className,
  value,
  onValueChange,
  onKeyDown,
  placeholder,
  "aria-label": ariaLabel,
  ...props
}: CommandInputProps) {
  const search = useSearchBinding(value, onValueChange)

  return (
    <div data-slot="command-input-wrapper" className="p-1 pb-0">
      <InputGroup className="h-8! rounded-lg! border-input/30 bg-input/30 shadow-none! *:data-[slot=input-group-addon]:pl-2!">
        <CommandPrimitive.CommandInput
          data-slot="command-input"
          className={cn(
            "w-full text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          placeholder={placeholder}
          aria-label={ariaLabel ?? search?.label ?? placeholder}
          render={(inputProps) => (
            <input
              {...inputProps}
              onKeyDown={(event: React.KeyboardEvent<HTMLInputElement>) => {
                onKeyDown?.(event)
                if (event.key === "Escape" || event.isDefaultPrevented()) return
                inputProps.onKeyDown?.(event)
              }}
            />
          )}
          {...props}
        />
        <InputGroupAddon>
          <SearchIcon className="size-4 shrink-0 opacity-50" />
        </InputGroupAddon>
      </InputGroup>
    </div>
  )
}

function CommandList({
  className,
  ...props
}: Omit<React.ComponentProps<typeof CommandPrimitive.CommandList>, "className"> & {
  className?: string
}) {
  return (
    <CommandPrimitive.CommandList
      data-slot="command-list"
      className={cn(
        "no-scrollbar max-h-72 scroll-py-1 overflow-x-hidden overflow-y-auto outline-none",
        className
      )}
      {...props}
    />
  )
}

function CommandEmpty({
  className,
  ...props
}: Omit<React.ComponentProps<typeof CommandPrimitive.CommandEmpty>, "className"> & {
  className?: string
}) {
  return (
    <CommandPrimitive.CommandEmpty
      data-slot="command-empty"
      className={cn("py-6 text-center text-sm not-data-empty:hidden", className)}
      {...props}
    />
  )
}

function CommandGroup({
  className,
  heading,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandGroup>,
  "className" | "children"
> & {
  className?: string
  heading?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <CommandPrimitive.CommandGroup
      data-slot="command-group"
      className={cn(
        "overflow-hidden p-1 text-foreground **:data-[slot=command-group-label]:px-2 **:data-[slot=command-group-label]:py-1.5 **:data-[slot=command-group-label]:text-xs **:data-[slot=command-group-label]:font-medium **:data-[slot=command-group-label]:text-muted-foreground",
        className
      )}
      {...props}
    >
      {heading ? (
        <CommandPrimitive.CommandGroupLabel>{heading}</CommandPrimitive.CommandGroupLabel>
      ) : null}
      {children}
    </CommandPrimitive.CommandGroup>
  )
}

function CommandSeparator({
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandSeparator>,
  "className"
> & {
  className?: string
}) {
  return (
    <CommandPrimitive.CommandSeparator
      data-slot="command-separator"
      className={cn("-mx-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function CommandItem({
  className,
  children,
  value,
  onSelect,
  ...props
}: Omit<
  React.ComponentProps<typeof CommandPrimitive.CommandItem>,
  "className" | "children" | "onSelect"
> & {
  className?: string
  children?: React.ReactNode
  onSelect?: (value: string) => void
}) {
  return (
    <CommandPrimitive.CommandItem
      data-slot="command-item"
      value={value}
      onSelect={onSelect ? () => onSelect(value ?? "") : undefined}
      className={cn(
        "group/command-item relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none in-data-[slot=dialog-content]:rounded-lg! data-disabled:pointer-events-none data-disabled:opacity-50 data-highlighted:bg-muted data-highlighted:text-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-highlighted:*:[svg]:text-foreground",
        className
      )}
      {...props}
    >
      {children}
      <CheckIcon className="ml-auto opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100" />
    </CommandPrimitive.CommandItem>
  )
}

function CommandShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-data-highlighted/command-item:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
}
