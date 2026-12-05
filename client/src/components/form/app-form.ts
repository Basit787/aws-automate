import { createFormHook } from '@tanstack/react-form';

import { CheckboxField } from './checkbox-field';
import { fieldContext, formContext } from './context/form-contexts';
import { NumberField } from './number-field';
import { PasswordField } from './password-field';
import { SelectField } from './select-field';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';
import { TextareaField } from './textarea-field';

export const { useAppForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
    PasswordField,
    NumberField,
    SelectField,
    TextareaField,
    CheckboxField,
  },
  formComponents: { SubmitButton },
});
