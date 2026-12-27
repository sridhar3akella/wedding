# makes test/: the new page beside the live one, sharing its pictures and films. Demo mode: it never reaches the guest sheet
set -e; cd "$(dirname "$0")/.."; mkdir -p test; cp -r index.html css js test/
sed -i 's#url(\(["'"'"']\?\)\.\./#url(\1../../#g' test/css/*.css
sed -i 's#<meta charset="utf-8">#<meta charset="utf-8"><base href="../"><meta name="robots" content="noindex">#; s#"css/#"test/css/#g; s#"js/#"test/js/#g' test/index.html
sed -i "s#https://script.google.com/[^']*##g" test/js/config.js
