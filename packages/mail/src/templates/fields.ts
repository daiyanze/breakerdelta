export const TEMPLATE_NAMES = ["notice", "correction", "announcement", "letter"] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

export const FIELD_NAMES = [
  "greeting",
  "headline",
  "wrote",
  "should",
  "message",
  "signoff",
  "buttonLabel",
  "buttonHref",
] as const;
export type FieldName = (typeof FIELD_NAMES)[number];

export interface TemplateFields {
  fields: readonly FieldName[];
  required: readonly FieldName[];
}

export const TEMPLATE_FIELDS: { readonly [T in TemplateName]: TemplateFields } = {
  notice: {
    fields: ["headline", "message", "buttonLabel", "buttonHref"],
    required: ["headline", "message"],
  },
  correction: {
    fields: ["headline", "wrote", "should", "message", "buttonLabel", "buttonHref"],
    required: ["headline", "wrote", "should"],
  },
  announcement: {
    fields: ["headline", "message", "buttonLabel", "buttonHref"],
    required: ["headline", "message"],
  },
  letter: { fields: ["greeting", "message", "signoff"], required: ["message"] },
};
