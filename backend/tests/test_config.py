# backend/tests/test_config.py
"""JWT_SECRET start-up rules. core.config reads the environment at import time, so each
case imports it in a clean subprocess (the suite's own settings stay untouched)."""
import os
import subprocess
import sys

BACKEND = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def _import_config(**env):
    child_env = {k: v for k, v in os.environ.items() if k not in ("ENV", "JWT_SECRET")}
    child_env.update(env)
    code = "import sys; sys.path.insert(0, '.'); import core.config as c; print(len(c.settings.JWT_SECRET))"
    return subprocess.run([sys.executable, "-c", code], cwd=BACKEND, env=child_env,
                          capture_output=True, text=True, timeout=60)


def test_production_without_secret_refuses_to_start():
    # An empty value (not just an unset one) also stops backend/.env from filling it in.
    result = _import_config(ENV="production", JWT_SECRET="")
    assert result.returncode != 0
    assert "JWT_SECRET must be set when ENV=production" in result.stderr


def test_short_secret_is_rejected_in_any_environment():
    for env in ("production", "development"):
        result = _import_config(ENV=env, JWT_SECRET="too-short")
        assert result.returncode != 0, env
        assert "at least 32 characters" in result.stderr


def test_production_with_strong_secret_starts():
    result = _import_config(ENV="production", JWT_SECRET="x" * 40)
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "40"


def test_development_without_secret_gets_a_random_one():
    result = _import_config(ENV="development", JWT_SECRET="")
    assert result.returncode == 0, result.stderr
    assert int(result.stdout.strip()) >= 32
