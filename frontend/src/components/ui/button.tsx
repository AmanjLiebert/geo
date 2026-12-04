import * as React from "react";

export type ButtonVariant = "default" | "outline" | "destructive" | "secondary" | "ghost";
export type ButtonSize = "default" | "sm" | "lg" | "icon";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={className}
        data-slot="button"
        data-ui-action={variant === "default" ? "primary" : variant === "ghost" ? "text" : variant === "outline" ? "secondary" : variant}
        data-variant={variant}
        data-size={size}
        data-ui-size={size === "icon" ? "icon" : undefined}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
