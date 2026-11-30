import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-signal-500 text-white font-semibold hover:bg-[var(--accent-hover)]",
        yes: "bg-yes-500 text-white hover:bg-yes-600/90 font-semibold",
        no: "bg-no-500 text-white hover:bg-no-600/90 font-semibold",
        outline:
          "border border-ink-600 bg-transparent text-mist-100 hover:bg-ink-800 hover:border-ink-500",
        ghost: "bg-transparent text-mist-200 hover:bg-ink-800 hover:text-mist-50",
        subtle: "bg-ink-800 text-mist-100 hover:bg-ink-700 border border-ink-700",
        link: "text-signal-400 underline-offset-4 hover:underline",
        destructive: "bg-no-600 text-white hover:bg-no-500",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-12 px-7 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
    );
  }
);
Button.displayName = "Button";

export { buttonVariants };