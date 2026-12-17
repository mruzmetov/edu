import { LuArrowRight } from 'react-icons/lu'

export function ArrowIcon({ className = 'size-3.5' }: { className?: string }) {
  return <LuArrowRight className={className} aria-hidden="true" />
}
