# Установка и быстрый старт

## Установка

```bash
npm install @shulya/liquid-glass
```

Или через `pnpm` / `yarn`:

```bash
pnpm add @shulya/liquid-glass
yarn add @shulya/liquid-glass
```

## Быстрый старт (Vanilla JS)

### 1. Через `createLiquidGlass` или `LiquidGlassController`

```js
import { createLiquidGlass } from '@shulya/liquid-glass';

const el = document.querySelector('.glass-card');
const glass = createLiquidGlass(el, {
  rim: 16,
  ior: 1.46,
  height: 18,
  frosted: 0,
  fusionDistance: 88
});

// Обновление параметров на лету
glass.update({ frosted: 12 });

// Очистка при удалении элемента
glass.destroy();
```

### 2. Авто-монтирование по HTML-атрибуту (`autoMount`)

```html
<div
  class="glass-card"
  data-liquid-glass
  data-lg-rim="18"
  data-lg-ior="1.5"
  data-lg-frosted="8"
>
  Контент внутри стекла
</div>

<script type="module">
  import { autoMount } from '@shulya/liquid-glass';
  autoMount();
</script>
```

## Быстрый старт (React)

```tsx
import { LiquidGlass } from '@shulya/liquid-glass/react';

export function Card() {
  return (
    <LiquidGlass
      rim={16}
      ior={1.46}
      height={18}
      frosted={0}
      className="rounded-2xl p-6 bg-slate-900/20"
    >
      <h2 className="text-white font-semibold">Liquid Glass</h2>
    </LiquidGlass>
  );
}
```

## Экспортируемые точки входа

| Точка входа | Назначение |
| --- | --- |
| `@shulya/liquid-glass` | Ядро (`LiquidGlassController`, `createLiquidGlass`, `autoMount`, `WebGLGlassRenderer`, константы) |
| `@shulya/liquid-glass/react` | `<LiquidGlass>` и хук `useLiquidGlass` |
| `@shulya/liquid-glass/vue` | `<LiquidGlass>`, директива `vLiquidGlass`, плагин `LiquidGlassPlugin` |
| `@shulya/liquid-glass/svelte` | Svelte action `liquidGlass` |
| `@shulya/liquid-glass/angular` | Директива `LiquidGlassDirective` и `attachAngularLiquidGlass` |
| `@shulya/liquid-glass/solid` | `<LiquidGlass>` и директива `liquidGlass` |
| `@shulya/liquid-glass/tables` | Предвычисленные таблицы оптики и размытия |
