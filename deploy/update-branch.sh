#!/usr/bin/env bash
# Commits compose.yaml, with IMAGE filled in, as the only file of the `deploy` branch.
# Portainer redeploys when that branch gets a new commit, so an unchanged file must not create one.
set -euo pipefail
: "${IMAGE:?the image to deploy, pinned by digest}"

message="deploy: ${GITHUB_SHA:-$(git rev-parse HEAD)}"
compose=$(docker compose --file "$(dirname "$0")/compose.yaml" config --no-normalize)
blob=$(git hash-object -w --stdin <<< "$compose")
tree=$(printf '100644 blob %s\tcompose.yaml\n' "$blob" | git mktree)

parent=()
if git fetch --quiet --depth=1 origin refs/heads/deploy 2> /dev/null; then
	if [[ $(git rev-parse 'FETCH_HEAD^{tree}') == "$tree" ]]; then
		echo "The deploy branch already points at $IMAGE."
		exit
	fi
	parent=(-p "$(git rev-parse FETCH_HEAD)")
fi

export GIT_AUTHOR_NAME='github-actions[bot]' GIT_AUTHOR_EMAIL='41898282+github-actions[bot]@users.noreply.github.com'
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
commit=$(git commit-tree "$tree" ${parent[@]+"${parent[@]}"} -m "$message")
git push origin "$commit:refs/heads/deploy"
