import pytest

from latex_pipeline.safety import (
    check_unbalanced_braces,
    find_control_chars,
    find_forbidden,
    find_unwrapped_math,
    normalize_unicode_math,
)

FORBIDDEN_COMMANDS = [
    r"\usepackage",
    r"\documentclass",
    r"\input",
    r"\include",
    r"\write",
    r"\openin",
    r"\openout",
    r"\immediate",
    r"\def",
    r"\newcommand",
    r"\renewcommand",
    r"\catcode",
    r"\csname",
    r"\makeatletter",
]


@pytest.mark.parametrize("command", FORBIDDEN_COMMANDS)
def test_find_forbidden_reports_each_forbidden_command(command: str) -> None:
    assert find_forbidden(f"testo {command}{{x}}") == [command]


def test_find_forbidden_reports_commands_once_in_order() -> None:
    assert find_forbidden(r"\def\a{1} \usepackage{x} \def\b{2}") == [
        r"\def",
        r"\usepackage",
    ]


def test_find_forbidden_matches_whole_command_names_and_skips_line_breaks() -> None:
    assert find_forbidden(r"\inputs \defx \written a \\def b") == []


def test_find_forbidden_rejects_csname_input_escape() -> None:
    assert find_forbidden(r"\csname input\endcsname{/etc/passwd}") == [r"\csname"]


def test_find_forbidden_rejects_tex_character_translation() -> None:
    assert find_forbidden("$^^5cinput{/etc/passwd}$") == ["^^"]


def test_find_forbidden_rejects_makeatletter_input_escape() -> None:
    assert find_forbidden(r"\makeatletter\@input{/etc/passwd}\makeatother") == [r"\makeatletter"]


@pytest.mark.parametrize(
    ("character", "name"),
    [
        ("\t", "tab"),
        ("\b", "backspace"),
        ("\f", "form feed"),
        ("\r", "carriage return"),
        ("\x07", "U+0007"),
        ("\x7f", "U+007F"),
    ],
)
def test_find_control_chars_names_control_characters(character: str, name: str) -> None:
    assert find_control_chars(f"a{character}b") == [name]


def test_find_control_chars_reports_kinds_once_and_ignores_newlines() -> None:
    assert find_control_chars("a\tb\nc\fd\ta") == ["tab", "form feed"]


@pytest.mark.parametrize(
    "latex",
    [
        r"\begin{equation*}x = 1\end{equation*}",
        r"La derivata di $x^2$ è $2x$.",
        r"\{a,b\}",
        "",
    ],
)
def test_check_unbalanced_braces_accepts_balanced_latex(latex: str) -> None:
    assert check_unbalanced_braces(latex) is None


def test_check_unbalanced_braces_ignores_comments() -> None:
    assert check_unbalanced_braces("x {y} % } commento\n z") is None


def test_check_unbalanced_braces_reports_unclosed_opening_brace() -> None:
    error = check_unbalanced_braces(r"\frac{a}{b")

    assert error is not None
    assert "non chiuse" in error


def test_check_unbalanced_braces_reports_extra_closing_brace() -> None:
    error = check_unbalanced_braces(r"\frac{a}{b}}")

    assert error is not None
    assert "senza corrispondente aperta" in error


def test_find_unwrapped_math_reports_commands_outside_math_mode() -> None:
    assert find_unwrapped_math(r"Calcola \frac{a+b}{c} e \sqrt{x}.") == [
        r"\frac",
        r"\sqrt",
    ]


@pytest.mark.parametrize(
    "latex",
    [
        r"$\frac{a}{b}$",
        r"$$\sum_{i=1}^{n} i$$",
        r"\(\sqrt{x}\)",
        r"\[\int_0^1 x\,dx\]",
        r"\begin{align*}\frac{a}{b}\end{align*}",
    ],
)
def test_find_unwrapped_math_accepts_math_commands_inside_math_mode(latex: str) -> None:
    assert find_unwrapped_math(latex) == []


def test_find_unwrapped_math_reports_bare_scripts_but_ignores_escaped_ones() -> None:
    assert find_unwrapped_math(r"x^2 + x_1 + x\_file") == ["^", "_"]


def test_find_unwrapped_math_ignores_comments_and_non_math_commands() -> None:
    assert find_unwrapped_math(r"\section{Derivate} % \frac{x}{y} z^2") == []


def test_normalize_unicode_math_converts_greek_symbols_and_spacing() -> None:
    assert normalize_unicode_math("2πr + α = β") == r"2\pi r + \alpha = \beta"


@pytest.mark.parametrize(
    ("symbol", "command"),
    [
        ("α", r"\alpha"),
        ("ϵ", r"\epsilon"),
        ("ϑ", r"\theta"),
        ("ς", r"\sigma"),
        ("Γ", r"\Gamma"),
        ("Ω", r"\Omega"),
        ("±", r"\pm"),
        ("∙", r"\cdot"),
        ("√", r"\sqrt"),
        ("∞", r"\infty"),
        ("≤", r"\le"),
        ("≥", r"\ge"),
        ("≠", r"\neq"),
        ("∈", r"\in"),
        ("⊆", r"\subseteq"),
        ("∪", r"\cup"),
        ("∫", r"\int"),
        ("∇", r"\nabla"),
        ("ℝ", r"\mathbb{R}"),
        ("ℂ", r"\mathbb{C}"),
    ],
)
def test_normalize_unicode_math_mapping(symbol: str, command: str) -> None:
    assert normalize_unicode_math(f"${symbol}$") == f"${command}$"


def test_normalize_unicode_math_keeps_text_safe_symbols_outside_math() -> None:
    assert normalize_unicode_math("Testo ± × ÷ ·.") == "Testo ± × ÷ ·."
    assert normalize_unicode_math(r"$a ± b × c ÷ d · e$") == r"$a \pm b \times c \div d \cdot e$"


def test_find_unwrapped_math_detects_unicode_relations_after_normalization() -> None:
    normalized = normalize_unicode_math("a ≤ b e c ≥ d")

    assert find_unwrapped_math(normalized) == [r"\le", r"\ge"]
