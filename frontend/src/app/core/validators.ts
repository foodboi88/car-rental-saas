import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Kiểm tra mẫu trên giá trị đã cắt khoảng trắng, đúng với dữ liệu sẽ gửi đi. Ô trống để `required` quyết định. */
export function trimmedPattern(pattern: RegExp): ValidatorFn {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const value = control.value.trim();
    return !value || pattern.test(value) ? null : { pattern: true };
  };
}
