# もしもの話 ローンチパック

公開用ファイルを、編集元の `dist/` から `launch-dist/` に生成します。追加パッケージのインストールは不要です。Node.js 22以降で動作し、GitHub ActionsではNode.js 24を使います。

2026年12月12日にGitHub Pagesで一般公開しました。公開サイトは [もしもの話](https://djnaoyaman.github.io/mosimo/)、ソースと事例データは公開リポジトリ [djnaoyaman/mosimo](https://github.com/djnaoyaman/mosimo) にあります。確認用Siteは、オーナー限定の確認環境として引き続き使います。

フッターの制作クレジットとエッセイの署名には、[MINA総合サイト](https://djnaoyaman.github.io/)への戻りリンクを掲載しています。

## 生成するもの

| 項目 | 内容 |
| --- | --- |
| 静的HTML | トップ、使い方とMINAのエッセイ、相談先、収集範囲、一覧3ページ、各おはなし・練習・事例 |
| 共有 | 各ページのタイトル、説明文、canonical、Open Graph、Twitter large image card |
| 共有画像 | `assets/ogp.png`、1200 × 630 px。ロゴやアイコンも同じ配信元に置きます |
| 構造化データ | WebSite、WebPage、制作者MINAのPersonをJSON-LDで記載 |
| 端末のアイコン | SVG、ICO、32 px PNG、Apple用180 px、ホーム画面用192 pxと512 px |
| 配信用ファイル | `site.webmanifest`、`sitemap.xml`、`robots.txt`、`404.html`、`.nojekyll` |
| 継続公開 | `main`の更新をActionsで検証し、通過したものをGitHub Pagesに自動配信 |

現在のデータでは89ページを生成します。数は内容から計算するため、おはなし・練習・事例を足すと増えます。本文と主要リンクはHTML自体に含まれ、JavaScriptの実行前にも読めます。ページ操作は既存のJavaScriptが引き継ぎます。

## ローカルで生成する

```sh
node scripts/check-content.mjs
node scripts/build-launch.mjs --base-url https://djnaoyaman.github.io/mosimo/
node scripts/check-launch.mjs
```

公開URLを変更するときは、同じスクリプトに新しいURLを渡して再生成します。末尾の `/` は自動で揃えます。パスを含むプロジェクトサイトにも、独自ドメイン直下にも対応します。

```sh
BASE_URL=https://example.com/ node scripts/build-launch.mjs --out launch-dist-preview
node scripts/check-launch.mjs --out launch-dist-preview
```

`--out`はプロジェクト直下の`launch-dist`または`launch-dist-任意の英小文字名`を指定できます。その出力フォルダーは再生成時に置き換わります。編集するのは`dist/`で、生成物への直接編集は次のビルドで上書きされます。

ローカル表示用には、ドメイン直下のURLで別の出力を作り、そのフォルダーをHTTPサーバーで配信します。canonicalは指定した公開URLを保持します。

```sh
node scripts/build-launch.mjs --base-url https://preview.example/ --out launch-dist-preview
python3 -m http.server 4173 --directory launch-dist-preview
```

ブラウザーで `http://localhost:4173/` を開きます。`file://`での直接表示には対応しません。

## GitHub Pagesの公開設定

初回公開は完了しています。現在は次の設定と手順で運用します。

1. 公開リポジトリ `djnaoyaman/mosimo` の`main`ブランチでソースを管理します。生成物の`launch-dist/`は登録しません。
2. リポジトリのSettings → Pages → Build and deployment → Sourceで`GitHub Actions`を選びます。
3. `main`へのpushで、Actionsの`Publish mosimo to GitHub Pages`が実行されます。手動で配信するときは`Run workflow`を使います。
4. `build`と`deploy`の完了を確認し、実行結果の`github-pages`環境に表示されたURLを開きます。
5. トップページ、カードや練習の直接URL、共有画像、404の表示を公開先で確認します。

ワークフローはGitHub公式のActionsのみを使い、Pages設定が返す公開URLからcanonicalや共有画像URLを生成します。リポジトリを非公開に変更した場合は、内容確認・生成・出力検証まで実行し、Pagesの設定取得と公開ジョブを省く構成です。公開設定とActionsの実行権限が必要です。Pagesを使えるリポジトリの公開範囲は契約プランによって異なります。

独自ドメインを使う場合は、GitHub Pages側でドメインとDNSを設定し、設定後に再実行してください。ソースにCNAMEを書くだけでは公開設定の代わりになりません。

## 共有URLの仕組み

```text
トップ              /
おとなへ            /about/
こまったら          /help/
収集範囲            /coverage/
おはなし一覧        /topics/
練習一覧            /practice/
事例一覧            /sources/
おはなし            /story/{id}/
練習                /practice/{id}/
事例                /case/{id}/
```

GitHub Pagesのプロジェクトサイトでは、この前に`/mosimo/`が付きます。URLの`#`より後だけでページを区別すると共有サービスに個別の情報を渡しにくいため、共有用の入口には実在するHTMLを生成しています。カードをめくった後の操作は従来のハッシュ遷移で、練習中の選択をメモリに保持します。

操作後はURLのパスとcanonicalも表示中のページに追随し、カードの途中や読み物などで必要なハッシュだけを残すため、一覧へ移動した後の再読み込みやブラウザーの「戻る」でもページを復元できます。

生成HTMLは`data-initial-route`と`data-site-root`を持ちます。アプリはこの値から初期ページと`content.json`の場所を読み取ります。`<base>`は使わず、相対リンクの解釈がカード操作を変えないようにしています。共有ボタンはおはなしの静的URLをコピーします。

`site.webmanifest`はアイコンとホーム画面からの起動先を提供します。オフライン用のService Workerは含めていません。`robots.txt`は出力に含めますが、GitHub Pagesの`/mosimo/robots.txt`はドメイン直下のrobots.txtとしては扱われません。検索エンジンに登録する際は、生成したsitemapの実URLを指定できます。

## 公開前後に確認すること

`check-content.mjs`はデータとカード・練習の画面遷移を確認します。`check-launch.mjs`は生成した各HTMLの本文、OGP、canonical、JSON-LD、画像サイズ、内部リンク、sitemap、manifest、深いURLからの直接読み込みを確認します。

画面の見え方は、実際に配信したURLで別途確認します。

- 320 px程度の狭い画面、横向き、タブレット、パソコンで本文と操作が収まる
- 文字を拡大しても、カードの次へ・もどると「いまはパス」が押せる
- キーボードのTabで移動でき、フォーカスが見える
- ふりがなの切り替えと、練習のえらぶ・ためす・そなえるが動く
- スマートフォンの共有から開いたページも、同じおはなしで始まる
- MINAのクレジット、エッセイ、参考動画へのリンクがある
- 公開ページのHTMLにOGPがあり、共有画像URLが認証なしで取得できる

SNSのプレビューには各サービス側の取得やキャッシュが影響します。HTMLと画像が正しく配信されたことを確認した後、使うサービスでもリンクを試してください。

## 継続するための更新

事例の追加、事実関係や出典の更新、練習の見直しは`docs/editorial.md`と`dist/content.json`を中心に行います。`updatedAt`は内容を確認して更新した日に合わせます。自動の事例収集や自動監修は行いません。

`main`へ更新すると、内容の検証、静的HTML生成、生成物の検証を実行し、通過したものをGitHub Pagesへ配信します。失敗した場合はActionsのログを確認し、修正後に更新します。過去の状態へ戻す場合は、Gitの変更をrevertして同じ検証と公開を通します。

公開先を変更するときは、新しいURLで再生成してください。生成物をそのまま別のパスへ移すだけでは、canonicalや画像URL、ホーム画面の起動先が前のURLのまま残ります。

## 実装時に確認した公式資料

- [GitHub Pagesでカスタムワークフローを使う](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [GitHub Pagesの公開元を設定する](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [GitHub公式 setup-node](https://github.com/actions/setup-node)
- [Open Graph protocol](https://ogp.me/)

GitHubの設定・Actions要件とOpen Graphの必須項目を、この資料に基づいて実装しています。
