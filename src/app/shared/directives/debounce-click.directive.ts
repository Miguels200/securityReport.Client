import { Directive, EventEmitter, HostListener, Input, Output } from '@angular/core';

/**
 * Directiva para debounce de clics
 * Previene múltiples clics en corto tiempo
 * Uso: <button appDebounceClick (debounceClick)="onAction()">Click</button>
 */
@Directive({
  selector: '[appDebounceClick]',
  standalone: true
})
export class DebounceClickDirective {
  @Output() debounceClick = new EventEmitter<void>();
  @Input() debounceTime = 300; // milisegundos

  private isClicking = false;

  @HostListener('click')
  onHostClick(): void {
    if (!this.isClicking) {
      this.isClicking = true;
      this.debounceClick.emit();

      setTimeout(() => {
        this.isClicking = false;
      }, this.debounceTime);
    }
  }
}
