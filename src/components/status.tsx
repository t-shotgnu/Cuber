import { statuses, statusLabels, type Status } from "@/types";
import { SelectField } from "./ui/select";

export const statusOptions = statuses.map((value) => ({ value, label: statusLabels[value], tone: `status-${value}` }));

export function StatusSelect({ value, onChange, disabled }: {
  value: Status; onChange: (value: Status) => void; disabled?: boolean;
}) {
  return <SelectField className="status-select" label="Learning status" value={value} options={statusOptions}
    disabled={disabled} onChange={onChange} />;
}
