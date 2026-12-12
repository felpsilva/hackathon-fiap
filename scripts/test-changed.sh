#!/usr/bin/env bash
# Portão dirigido: roda só os testes alterados e os que alcançam os arquivos
# alterados (jest --findRelatedTests), em cada app. Compara com o upstream do
# branch; sem upstream, com todo o histórico do branch. Inclui o que ainda não
# foi commitado. A suíte integral é outra coisa: npm run test:cov.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

ARVORE_VAZIA=4b825dc642cb6eb9a060e54bf8d69288fbee4904
if base=$(git merge-base HEAD '@{upstream}' 2>/dev/null); then
  :
elif git rev-parse --verify -q HEAD >/dev/null; then
  base=$ARVORE_VAZIA
else
  base=''
fi

alterados=$(
  {
    if [ -n "$base" ]; then
      git diff --name-only --diff-filter=d "$base" HEAD
    else
      git ls-files # repositório ainda sem commits: tudo o que está no índice
    fi
    git diff --name-only --diff-filter=d HEAD 2>/dev/null || true
    git ls-files --others --exclude-standard
  } | sort -u
)

status=0
rodar() {
  local app="$1" padrao="$2" arquivos=()
  while IFS= read -r arquivo; do
    [ -n "$arquivo" ] && [ -f "$arquivo" ] && arquivos+=("${arquivo#"$app"/}")
  done < <(printf '%s\n' "$alterados" | grep -E "^${app}/(src|test)/.*\.(${padrao})$" || true)

  if [ "${#arquivos[@]}" -eq 0 ]; then
    echo "[$app] nenhuma mudança: nenhum teste a rodar."
    return 0
  fi
  echo "[$app] ${#arquivos[@]} arquivo(s) alterado(s): rodando os testes relacionados."
  (cd "$app" && npx jest --findRelatedTests --passWithNoTests "${arquivos[@]}") || status=1
}

rodar apps/api 'ts'
rodar apps/web 'ts|tsx'
exit "$status"
