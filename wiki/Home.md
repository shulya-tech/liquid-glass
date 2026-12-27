# @shulya/liquid-glass Wiki

Аппаратно-ускоренный движок оптического UI «жидкого стекла» (Liquid Glass) на **Screen-Space WebGL** с автоматическим фоллбэком на **2D Canvas LUT** для React, Vue, Svelte, Angular, SolidJS и Vanilla JS.

- **Репозиторий:** https://github.com/shulya-tech/liquid-glass
- **Сайт / демо:** https://liquid.shulya.tech
- **Версия пакета:** `1.1.8-beta.0`
- **Лицензия:** MIT

## Ключевые особенности

- **Реальное преломление и дисперсия:** индекс преломления (`ior`), толщина кромки (`rim`), оптическая высота (`height`), слияние соседних стеклянных блоков (`fusionDistance`) и матовое размытие (`frosted`).
- **Сквозная многослойность по `z-index`:** верхнее стекло корректно преломляет нижнее стекло и его DOM-контент.
- **Поддержка скролл-контейнеров:** прокси-канвасы внутри скроллящихся родителей (`parentProxy`) не ломают позиционирование и не упираются в лимит WebGL-контекстов браузера.
- **Высокая производительность:** отсечение невидимых блоков через `IntersectionObserver`, быстрый кэш DOM (`dom-cache`), предвычисленные таблицы оптики и размытия, адаптивный DPR для мобильных устройств и Safari.
- **Нулевые обязательные зависимости:** адаптеры под все популярные фреймворки опциональны.

## Разделы Wiki

1. [[Installation-and-Quick-Start|Installation and Quick Start]] — установка и первый запуск
2. [[Optical-Options|Optical Options]] — параметры оптики, лимиты и цвет стекла
3. [[Framework-Adapters|Framework Adapters]] — React, Vue, Svelte, Angular, SolidJS
4. [[Architecture-and-Performance|Architecture & Performance]] — как устроен движок и оптимизации
5. [[Troubleshooting|Troubleshooting]] — частые проблемы (WebGL-фоны, скролл, z-index)
