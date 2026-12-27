# Адаптеры для фреймворков

## React (`@shulya/liquid-glass/react`)

### Компонент `<LiquidGlass>`

Поддерживает полиморфный проп `as` (по умолчанию `'div'`) и проброс `ref`.

```tsx
import { LiquidGlass } from '@shulya/liquid-glass/react';

export function NavBar() {
  return (
    <LiquidGlass
      as="nav"
      rim={16}
      ior={1.48}
      frosted={0}
      className="fixed top-4 inset-x-4 rounded-full px-6 py-3"
    >
      Навигация
    </LiquidGlass>
  );
}
```

### Хук `useLiquidGlass`

```tsx
import { useLiquidGlass } from '@shulya/liquid-glass/react';

export function CustomButton() {
  const glassRef = useLiquidGlass({ rim: 14, ior: 1.46, frosted: 6 });
  return (
    <button ref={glassRef} className="rounded-xl px-4 py-2">
      Нажми меня
    </button>
  );
}
```

---

## Vue 3 (`@shulya/liquid-glass/vue`)

### Компонент или директива `vLiquidGlass`

```vue
<script setup>
import { LiquidGlass, vLiquidGlass } from '@shulya/liquid-glass/vue';
</script>

<template>
  <LiquidGlass :rim="16" :ior="1.46" :frosted="8" class="card">
    Через компонент
  </LiquidGlass>

  <div v-liquid-glass="{ rim: 16, frosted: 0 }" class="card">
    Через директиву
  </div>
</template>
```

Также доступен плагин `LiquidGlassPlugin` (`app.use(LiquidGlassPlugin)`), который глобально регистрирует `<LiquidGlass>` и директиву `v-liquid-glass`.

---

## Svelte (`@shulya/liquid-glass/svelte`)

```svelte
<script>
  import { liquidGlass } from '@shulya/liquid-glass/svelte';
</script>

<div use:liquidGlass={{ rim: 16, ior: 1.46, frosted: 6 }} class="panel">
  Svelte панель
</div>
```

---

## Angular (`@shulya/liquid-glass/angular`)

```ts
import { Component } from '@angular/core';
import { LiquidGlassDirective } from '@shulya/liquid-glass/angular';

@Component({
  selector: 'app-card',
  standalone: true,
  imports: [LiquidGlassDirective],
  template: `
    <div liquidGlass [lgRim]="16" [lgIor]="1.46" [lgFrosted]="8">
      Angular блок
    </div>
  `
})
export class CardComponent {}
```

Для программного подключения также экспортируется `attachAngularLiquidGlass(elementRef, options)`.

---

## SolidJS (`@shulya/liquid-glass/solid`)

```tsx
import { LiquidGlass, liquidGlass } from '@shulya/liquid-glass/solid';

export function Panel() {
  return (
    <>
      <LiquidGlass rim={16} frosted={8} class="panel">
        Solid компонент
      </LiquidGlass>

      <div use:liquidGlass={{ rim: 16, frosted: 0 }} class="panel">
        Solid директива
      </div>
    </>
  );
}
```
