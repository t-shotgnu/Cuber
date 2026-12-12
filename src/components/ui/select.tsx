import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { Select } from "radix-ui";
import { cn } from "@/lib/utils";

type Option<Value extends string> = {
  value: Value;
  label: string;
  disabled?: boolean;
  tone?: string;
};

// Radix reserves an empty value for its placeholder, while several filters use it for "All".
const keyFor = (value: string) => `option:${value}`;

export function SelectField<Value extends string>({ label, value, options, onChange, disabled, required, className }: {
  label: string;
  value: Value;
  options: readonly Option<Value>[];
  onChange: (value: Value) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
}) {
  const selected = options.find((option) => option.value === value);
  return <Select.Root value={selected ? keyFor(selected.value) : ""} disabled={disabled || options.length === 0}
    required={required} onValueChange={(key) => {
      const option = options.find((entry) => keyFor(entry.value) === key);
      if (option) onChange(option.value);
    }}>
    <Select.Trigger type="button" className={cn("select-trigger", className)} aria-label={label}>
      {selected?.tone && <span className={cn("select-dot", selected.tone)} aria-hidden="true" />}
      <span className="select-label"><Select.Value placeholder="Select an option" /></span>
      <Select.Icon asChild><ChevronDown className="select-chevron" size={14} /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="select-menu" position="popper" sideOffset={5} collisionPadding={8}>
        <Select.ScrollUpButton className="select-scroll"><ChevronUp size={14} /></Select.ScrollUpButton>
        <Select.Viewport className="select-viewport">
          {options.map((option) => <Select.Item className="select-option" key={option.value}
            value={keyFor(option.value)} disabled={option.disabled}>
            {option.tone && <span className={cn("select-dot", option.tone)} aria-hidden="true" />}
            <Select.ItemText>{option.label}</Select.ItemText>
            <Select.ItemIndicator className="select-check"><Check size={14} /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="select-scroll"><ChevronDown size={14} /></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}
