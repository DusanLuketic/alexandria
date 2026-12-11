import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <circle cx="16" cy="7.2" r="1.9" className="fill-primary-foreground" />
      <path d="M13.6 11h4.8l1.9 14h-8.6z" className="fill-primary-foreground" />
      <path d="M9 25.6h14v1.8H9z" className="fill-primary-foreground" />
      <path d="M14.1 15.4h3.8v1.3h-3.8zM13.6 19.6h4.8v1.3h-4.8z" className="fill-primary" />
    </svg>
  )
}
