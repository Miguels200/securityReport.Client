import { Directive, ElementRef, Input, AfterViewInit } from '@angular/core';

/**
 * Directiva para auto-focus en inputs
 * Automáticamente enfoca el input al cargar el componente
 * Uso: <input appAutoFocus />
 */
@Directive({
  selector: '[appAutoFocus]',
  standalone: true
})
export class AutoFocusDirective implements AfterViewInit {
  @Input() appAutoFocus = true;

  constructor(private el: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    if (this.appAutoFocus) {
      setTimeout(() => {
        const input = this.el.nativeElement.querySelector('input') || this.el.nativeElement;
        input.focus();
      }, 100);
    }
  }
}
