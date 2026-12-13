import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ButtonProps = React.ComponentProps<typeof Button>;

/** The admin's retro offset-shadow button. Was copy-pasted into three files. */
export default function RetroButton({ className, ...props }: ButtonProps): React.JSX.Element {
  return (
    <Button
      {...props}
      className={cn(
        'rounded-md border-2 border-foreground bg-amber-100 text-foreground shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:opacity-50 disabled:shadow-none',
        className,
      )}
    />
  );
}
