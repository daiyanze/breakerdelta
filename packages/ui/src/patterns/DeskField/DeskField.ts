import { Field, type FieldProps } from "dicranum";

export type DeskFieldProps = FieldProps & { value?: string | undefined };

export const DeskField: (props: DeskFieldProps) => ReturnType<typeof Field> = Field;
