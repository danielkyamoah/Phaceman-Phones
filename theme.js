(() => {
    const STORAGE_KEY = 'phacemanTheme';
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const savedTheme = localStorage.getItem(STORAGE_KEY) || 'system';

    const resolveTheme = (choice) => {
        if (choice === 'system') return systemTheme.matches ? 'dark' : 'light';
        return choice === 'dark' ? 'dark' : 'light';
    };

    const applyTheme = (choice, animate = true) => {
        const theme = resolveTheme(choice);
        if (animate) document.documentElement.classList.add('theme-changing');
        document.documentElement.dataset.themeChoice = choice;
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;

        document.querySelectorAll('[data-theme-option]').forEach((button) => {
            const active = button.dataset.themeOption === choice;
            button.classList.toggle('active', active);
            button.setAttribute('aria-checked', String(active));
        });

        if (animate) {
            window.setTimeout(() => document.documentElement.classList.remove('theme-changing'), 450);
        }
    };

    applyTheme(savedTheme, false);

    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) applyTheme(event.newValue || 'system');
    });

    systemTheme.addEventListener?.('change', () => {
        if ((localStorage.getItem(STORAGE_KEY) || 'system') === 'system') {
            applyTheme('system');
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        const togglers = document.querySelectorAll('[data-theme-toggler]');

        togglers.forEach((toggler) => {
            const menu = toggler.parentElement.querySelector('[data-theme-menu]');

            const closeMenu = () => {
                menu?.classList.remove('open');
                toggler.setAttribute('aria-expanded', 'false');
            };

            toggler.addEventListener('click', (event) => {
                event.stopPropagation();
                const open = !menu?.classList.contains('open');
                document.querySelectorAll('[data-theme-menu].open').forEach((other) => {
                    if (other !== menu) other.classList.remove('open');
                });
                menu?.classList.toggle('open', open);
                toggler.setAttribute('aria-expanded', String(open));
            });

            menu?.querySelectorAll('[data-theme-option]').forEach((button) => {
                button.addEventListener('click', () => {
                    const choice = button.dataset.themeOption;
                    localStorage.setItem(STORAGE_KEY, choice);
                    applyTheme(choice);
                    closeMenu();
                });
            });
        });

        document.addEventListener('click', () => {
            document.querySelectorAll('[data-theme-menu].open').forEach((menu) => menu.classList.remove('open'));
            document.querySelectorAll('[data-theme-toggler]').forEach((toggler) => toggler.setAttribute('aria-expanded', 'false'));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                document.querySelectorAll('[data-theme-menu].open').forEach((menu) => menu.classList.remove('open'));
                document.querySelectorAll('[data-theme-toggler]').forEach((toggler) => toggler.setAttribute('aria-expanded', 'false'));
            }
        });

        applyTheme(savedTheme, false);
    });
})();
