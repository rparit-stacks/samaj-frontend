import * as React from "react";
import { cn } from "@/lib/utils";

export interface AuthFieldProps extends Omit<React.ComponentProps<"input">, "size"> {
  label: string;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  containerClassName?: string;
  error?: string;
  /** Short hint shown under the field while there is no error. */
  helper?: React.ReactNode;
  /** Appends "(optional)" to the label. */
  optional?: boolean;
}

const AuthField = React.forwardRef<HTMLInputElement, AuthFieldProps>(
  (
    {
      label,
      leadingIcon,
      trailingIcon,
      className,
      containerClassName,
      error,
      helper,
      optional,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const fieldId = id ?? generatedId;
    const messageId = `${fieldId}-msg`;
    const hasMessage = Boolean(error) || Boolean(helper);

    return (
      <div className={cn("space-y-2", containerClassName)}>
        <label htmlFor={fieldId} className="block text-sm font-semibold text-foreground">
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-muted-foreground">(optional)</span>
          ) : null}
        </label>
        <div className="relative">
          {leadingIcon ? (
            <span
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:h-[18px] [&_svg]:w-[18px]"
              aria-hidden="true"
            >
              {leadingIcon}
            </span>
          ) : null}
          <input
            id={fieldId}
            ref={ref}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={hasMessage ? messageId : undefined}
            className={cn(
              "flex h-12 w-full scroll-my-28 rounded-xl border-[1.5px] border-input bg-card px-4 text-base text-foreground",
              "placeholder:text-muted-foreground/70",
              "transition-[border-color,box-shadow] duration-150",
              "focus-visible:outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/20",
              "disabled:cursor-not-allowed disabled:opacity-60",
              leadingIcon && "pl-11",
              trailingIcon && "pr-14",
              error &&
                "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/20",
              className
            )}
            {...props}
          />
          {trailingIcon ? (
            <span className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center">
              {trailingIcon}
            </span>
          ) : null}
        </div>
        {error ? (
          <p id={messageId} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : helper ? (
          <p id={messageId} className="text-sm text-muted-foreground">
            {helper}
          </p>
        ) : null}
      </div>
    );
  }
);
AuthField.displayName = "AuthField";

export { AuthField };
