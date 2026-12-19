# GitPulse Kullanım Kılavuzu

GitPulse, bir kod tabanındaki dil ve satır dağılımını Git katkı geçmişiyle birleştiren komut satırı aracıdır. Kod, yorum ve boş satırları sayabilir; commit geçmişindeki ekleme ve silmeleri yazarlara dağıtabilir; mevcut kod sahipliğini `git blame` üzerinden hesaplayabilir ve iki commit’i karşılaştırabilir.

## 1. Gereksinimler

- Node.js 20 veya daha yeni bir sürüm
- Yazar ve commit karşılaştırma analizleri için Git
- İncelenecek projeye okuma erişimi

Sürümleri kontrol etmek için:

```bash
node --version
npm --version
git --version
```

## 2. Kurulum

Proje dizininde bağımlılıkları yükleyip uygulamayı derleyin:

```bash
npm install
npm run build
```

Geliştirme sırasında GitPulse şu şekilde çalıştırılabilir:

```bash
npm run dev -- code
```

`gitpulse` komutunu sistem genelinde kullanmak için projeyi yerel olarak bağlayın:

```bash
npm link
gitpulse --help
```

Global bağlantı kurmadan derlenmiş uygulamayı da doğrudan çalıştırabilirsiniz:

```bash
node dist/cli.js code
```

## 3. Temel kullanım

Genel komut biçimi:

```text
gitpulse [seçenekler] [komut] [referanslar]
```

Desteklenen komutlar:

| Komut | Açıklama |
| --- | --- |
| `all` | Kod özeti ile yazar analizini birlikte gösterir. Varsayılan komuttur. |
| `code` | Dil bazında dosya, kod, yorum ve boş satır sayılarını gösterir. |
| `authors` | Commit geçmişini ve mevcut kod sahipliğini yazarlara göre gösterir. |
| `files` | Kod metriklerini dosya bazında gösterir. |
| `commit` | Seçilen tek commit’in katkısını, etkisini ve değiştirdiği dosyaları gösterir. |
| `commits` | Son, ilk, tüm, seçilmiş veya aralıktaki commitleri toplu analiz eder. |
| `compare` | İki Git commit’i veya referansı arasındaki kod tabanı değişimini gösterir. |

Komut verilmezse `all` çalışır:

```bash
gitpulse
gitpulse all
```

## 4. Kod analizi

Dil bazında genel kod dağılımını görmek için:

```bash
gitpulse code
```

Örnek çıktı sütunları:

| Sütun | Anlamı |
| --- | --- |
| Language | Algılanan programlama veya işaretleme dili |
| Files | Bu dildeki dosya sayısı |
| Lines | Toplam fiziksel satır sayısı |
| Blank | Boş satır sayısı |
| Comment | Yalnızca yorum içeren satır sayısı |
| Code | Kod içeren satır sayısı |

Sadece TypeScript ve TSX dosyalarını incelemek için:

```bash
gitpulse code --ext ts,tsx
```

Belirli bir dizini incelemek için:

```bash
gitpulse code --cwd /projeler/uygulama
```

## 5. Dosya bazında analiz

Her dosyanın metriklerini ayrı görmek için:

```bash
gitpulse files
```

Yalnızca `src` altındaki Python dosyalarını göstermek için:

```bash
gitpulse files --include "src/**" --ext py
```

JSON çıktısını bir dosyaya kaydetmek için:

```bash
gitpulse files --format json > dosyalar.json
```

## 6. Yazar ve sahiplik analizi

Git geçmişini ve mevcut kod sahipliğini analiz etmek için:

```bash
gitpulse authors
```

Rapor şu metrikleri içerir:

| Metrik | Anlamı |
| --- | --- |
| Commits | Aktif filtrelere uyan en az bir dosyayı değiştiren commit sayısı |
| Added | Git geçmişinde eklenen satır sayısı |
| Removed | Git geçmişinde silinen satır sayısı |
| Active code | Mevcut dosyalarda `git blame` ile yazara bağlanan kod satırları |
| Share | Yazarın mevcut aktif kod içindeki yüzdesi |
| Language ownership | Yazarın her dildeki aktif satırları ve o dil içindeki sahiplik yüzdesi |

Belirli bir tarihten sonraki geçmişi incelemek için:

```bash
gitpulse authors --since "2026-01-01"
```

Bir tarih aralığı kullanmak için:

```bash
gitpulse authors --since "2026-01-01" --until "2026-06-30"
```

Git’in kabul ettiği göreli tarih ifadeleri de kullanılabilir:

```bash
gitpulse authors --since "2 weeks ago"
```

`--since` ve `--until`, commit, eklenen ve silinen satır toplamlarını sınırlar. Aktif kod sahipliği her zaman mevcut çalışma ağacını gösterir.

### Yazar kimliklerini birleştirme

Aynı kişinin farklı isim veya e-posta adresleriyle oluşturduğu katkıları tek isim altında toplayabilirsiniz:

```bash
gitpulse authors \
  --alias "ali@example.com=Ali Veli" \
  --alias "Ali V.=Ali Veli"
```

Eşittir işaretinin solunda mevcut isim veya e-posta, sağında raporda kullanılacak ortak isim bulunur.

## 7. Seçili commit incelemesi

Tek bir commit’in yaptığı katkıyı ayrıntılı incelemek için:

```bash
gitpulse commit <ref>
```

Ref verilmezse `HEAD` kullanılır:

```bash
gitpulse commit
gitpulse commit HEAD
```

Commit hash’i, branch, tag veya göreli Git referansı kullanılabilir:

```bash
gitpulse commit abc123
gitpulse commit feature/payment
gitpulse commit v2.0.0
gitpulse commit HEAD~5
```

Yalnızca rakam yazılırsa değer HEAD’den geriye doğru sıra numarası olarak yorumlanır. `1` en yeni commit olan `HEAD`, `2` ikinci en yeni commit olan `HEAD~1` anlamına gelir:

```bash
gitpulse commit 1
gitpulse commit 2
gitpulse commit 83
gitpulse commits 1 5 10 20
gitpulse compare 10 1
```

Sayı depodaki commit sayısından büyükse GitPulse toplam commit sayısını ve geçerli aralığı gösteren açıklayıcı hata verir.

Commit inceleme raporu şunları içerir:

- Tam commit hash’i ve kullanılan ref
- Author ve committer adı, e-postası ve tarihi
- Commit subject ve message body
- Parent commit bilgisi
- Değişen dosya sayısı
- Eklenen ve silinen satırlar
- Churn: eklenen + silinen satır toplamı
- Net katkı: eklenen - silinen satır
- Kod, yorum ve boş satır deltaları
- Dil bazında katkı ve SLOC etkisi
- Dosya bazında added, removed, churn ve net değerleri
- Binary dosya sayısı

Yalnızca belirli dosyalardaki katkıyı incelemek için standart filtreler kullanılabilir:

```bash
gitpulse commit HEAD --ext ts,tsx
gitpulse commit HEAD --include "src/**"
gitpulse commit HEAD --exclude "test/**,*.spec.ts"
gitpulse commit HEAD -i "src/modules/payment/**" -f json
```

Raporu Markdown dosyasına yazmak için:

```bash
gitpulse commit HEAD --format md > commit-inceleme.md
```

Root commit boş Git ağacıyla karşılaştırılır. Merge commit’lerde katkı ilk parent’a göre hesaplanır ve rapora bununla ilgili uyarı eklenir.

## 8. Çoklu commit ve geçmiş analizi

Hiç seçim verilmezse son 10 commit analiz edilir:

```bash
gitpulse commits
```

Tekil `commit` komutuyla `--last`, `--first`, `--all` veya `--from/--to` kullanılırsa GitPulse otomatik olarak toplu analiz moduna geçer. Bu iki komut eşdeğerdir:

```bash
gitpulse commit --last 10
gitpulse commits --last 10
```

Desteklenen seçim biçimleri:

```bash
gitpulse commits --last 10
gitpulse commits --first 10
gitpulse commits --all
gitpulse commits --all-commits
gitpulse commits abc123 def456 012abc
gitpulse commits --from v1.0.0 --to v2.0.0
```

`--from` ve `--to` aralığında iki uç da rapora dahil edilir. Başlangıç commit’i bitiş commit’inin ancestor’ı olmalıdır. `--to` verilmezse `HEAD` kullanılır:

```bash
gitpulse commits --from v2.0.0
```

`--last`, `--first` ve `--all` varsayılan olarak `HEAD` geçmişini kullanır. Başka bir geçmiş ucu seçilebilir:

```bash
gitpulse commits --last 25 --at origin/main
gitpulse commits --first 5 --at release/2.x
```

Toplu rapor şunları içerir:

- Commit, contributor, file-touch ve benzersiz dosya toplamları
- Added, removed, churn ve net katkı toplamları
- Kod, yorum ve boş satır deltaları
- Yazar bazında commit ve katkı dağılımı
- Dil bazında katkı ve SLOC etkisi
- Bütün seçili commitlerin özet tablosu
- En çok ekleme yapılan commitler
- En çok silme yapılan commitler
- En yüksek churn değerine sahip commitler
- En fazla dosya değiştiren commitler
- En büyük kod büyümesini ve küçülmesini yapan commitler

Her sıralamada varsayılan ilk 5 commit gösterilir. Sonuç sayısını değiştirmek için:

```bash
gitpulse commits --last 100 --top 10
```

Her commit’in dosya detaylarını da açmak için:

```bash
gitpulse commits --last 10 --details
gitpulse commits --first 10 --details -f md > ilk-10.md
```

Filtreler bütün seçili commitlere uygulanır:

```bash
gitpulse commits --last 30 --ext ts,tsx
gitpulse commits --from v1 --to v2 -i "src/**" -e "test/**"
gitpulse commits --all --alias "old@mail.example=Ortak Ad"
```

Sıralamalara JSON üzerinden doğrudan erişilebilir:

```bash
gitpulse commits --all -f json | jq '.rankings.mostAdded[0]'
gitpulse commits --all -f json | jq '.rankings.highestChurn[0]'
gitpulse commits --all -f json | jq '.rankings.mostFilesChanged[0]'
gitpulse commits --all -f json | jq '.rankings.largestCodeGrowth[0]'
```

`--all` büyük depolarda uzun sürebilir çünkü her commit’in Git ve SLOC etkisi ayrı hesaplanır. İlk denemede `--last` ile daha küçük bir küme seçmek daha uygundur.

## 9. Commit karşılaştırması

İki commit, branch veya tag arasındaki kod tabanı değişimini incelemek için:

```bash
gitpulse compare <eski-ref> <yeni-ref>
```

Örnekler:

```bash
gitpulse compare HEAD~10 HEAD
gitpulse compare v1.0.0 v2.0.0
gitpulse compare main feature/payment
gitpulse compare abc123 def456
```

İkinci referans verilmezse `HEAD` kullanılır:

```bash
gitpulse compare HEAD~20
```

Karşılaştırma raporunda şunlar bulunur:

- Değişen dosya sayısı
- Git diff’e göre eklenen ve silinen metin satırları
- Her dil için önceki ve sonraki dosya sayısı
- Her dil için önceki ve sonraki kod satırı sayısı
- Kod, yorum ve boş satır farkları
- Tüm dillerin toplam değişimi

Yalnızca belirli dosyaları karşılaştırabilirsiniz:

```bash
gitpulse compare v1.0.0 v2.0.0 --ext ts,tsx
gitpulse compare main feature/api --include "src/**"
gitpulse compare HEAD~5 HEAD --exclude "test/**,fixtures/**"
```

Markdown raporu üretmek için:

```bash
gitpulse compare v1.0.0 v2.0.0 --format md > karsilastirma.md
```

Karşılaştırma sırasında commit içerikleri doğrudan Git nesnelerinden okunur. Branch değiştirilmez, commit checkout yapılmaz ve çalışma ağacı değiştirilmez.

## 10. Dosya filtreleri

### Include filtresi

Yalnızca belirtilen glob desenleriyle eşleşen dosyaları inceler:

```bash
gitpulse code --include "src/**"
gitpulse code -i "*.ts,*.tsx"
```

Virgülle ayrılmış birden fazla desen verilebilir.

### Exclude filtresi

Belirtilen dosya veya dizinleri analiz dışında bırakır:

```bash
gitpulse code --exclude "test/**,fixtures/**"
gitpulse code -e "*.generated.ts,dist/**"
```

### Uzantı filtresi

Dosyaları uzantılarına göre sınırlar:

```bash
gitpulse code --ext ts,tsx,js
```

Uzantılar başında nokta kullanılarak da yazılabilir:

```bash
gitpulse code --ext .py,.pyw
```

### Filtre önceliği

Filtreler şu sırayla uygulanır:

1. Include desenleri aday dosyaları sınırlar.
2. Uzantı filtresi sonucu daraltır.
3. Exclude desenleri eşleşen dosyaları çıkarır.
4. Üretilmiş dosya filtresi etkinse generated, dependency ve lock dosyalarını çıkarır.

Exclude kuralları include kurallarından sonra çalıştığı için her zaman kazanır.

## 11. Gitignore ve üretilmiş dosyalar

GitPulse varsayılan olarak `.gitignore` kurallarına uyar. Kuralları yok saymak için:

```bash
gitpulse code --no-ignore
```

`.git` dizini güvenlik ve performans nedeniyle her zaman tarama dışında bırakılır.

Bağımlılık dizinleri, build çıktıları, lockfile’lar, minified dosyalar ve yaygın generated dosyalar varsayılan olarak hariç tutulur. Bunları analize dahil etmek için:

```bash
gitpulse code --include-generated
```

Hariç tutmayı açıkça belirtmek için:

```bash
gitpulse code --exclude-generated
```

`--include-generated` ve `--exclude-generated` aynı komutta birlikte kullanılamaz.

## 12. Çıktı biçimleri

### Terminal tablosu

Varsayılan çıktı biçimidir:

```bash
gitpulse code --format table
```

### JSON

Otomasyon, CI ve başka programlarla entegrasyon için:

```bash
gitpulse all --format json
gitpulse compare HEAD~1 HEAD -f json
```

### Markdown

Pull request, dokümantasyon veya rapor dosyaları için:

```bash
gitpulse authors --format md
gitpulse compare v1 v2 -f md > rapor.md
```

Kısa seçenek olarak `-f` kullanılabilir.

## 13. Yapılandırma dosyası

Sık kullanılan seçenekleri incelenen projenin kökündeki `.gitpulserc.json` dosyasına yazabilirsiniz:

```json
{
  "include": ["src/**", "scripts/**"],
  "exclude": ["src/generated/**", "fixtures/**"],
  "extensions": ["ts", "tsx"],
  "excludeGenerated": true,
  "aliases": {
    "old@example.com": "Ayşe Yılmaz",
    "Ayşe Y.": "Ayşe Yılmaz"
  },
  "defaultFormat": "table"
}
```

Komut satırında verilen include, exclude, uzantı ve format değerleri yapılandırma dosyasındaki karşılıklarının yerine geçer. Komut satırındaki alias değerleri yapılandırmadaki alias listesine eklenir; aynı anahtar yeniden verilirse komut satırı değeri kullanılır.

## 14. Başka bir projeyi inceleme

GitPulse’ı incelenecek dizinin içinde çalıştırmak zorunda değilsiniz. `--cwd` ile hedef dizini belirtebilirsiniz:

```bash
gitpulse code --cwd /home/kullanici/projeler/api
gitpulse authors --cwd ../mobil-uygulama
gitpulse compare v1.2.0 HEAD --cwd /projeler/web
```

Yapılandırma dosyası da `--cwd` ile seçilen dizinden okunur.

## 15. Git deposu olmayan dizinler

Git deposu olmayan bir dizinde:

- `code` ve `files` normal şekilde çalışır.
- `all`, kod analizini gösterir ve yazar analizinin atlandığına dair uyarı verir.
- `authors` hata verir çünkü Git geçmişi bulunmaz.
- `commit` hata verir çünkü incelenecek Git referansı bulunmaz.
- `commits` hata verir çünkü incelenecek Git geçmişi bulunmaz.
- `compare` hata verir çünkü karşılaştırılacak Git referansları bulunmaz.

## 16. Metriklerin yorumlanması

- GitPulse fiziksel satırları sayar; ifadeleri veya mantıksal kod deyimlerini saymaz.
- Aynı satırda hem kod hem yorum varsa satır kod olarak değerlendirilir.
- Yalnızca yorum bulunan satırlar comment olarak değerlendirilir.
- Binary dosyalar ve dili algılanamayan dosyalar SLOC analizine alınmaz.
- Aktif sahiplik, satırın ilk yazarını değil `git blame` tarafından gösterilen son değiştiriciyi temsil eder.
- Commit karşılaştırmasındaki diff satırları ile SLOC farkı aynı olmak zorunda değildir. Bir satırın değiştirilmesi Git tarafından bir silme ve bir ekleme olarak sayılırken toplam kod satırı değişmeyebilir.
- Tarihsel olarak silinmiş veya yeniden adlandırılmış ve artık aktif filtre kümesinde bulunmayan yolların katkıları ilk sürümde yazara bağlanmayabilir.

## 17. Sık karşılaşılan hatalar

### Dizin Git deposu değil

```text
error: ... is not inside a Git repository
```

`authors` veya `compare` komutunu bir Git deposunda çalıştırın ya da doğru dizini `--cwd` ile verin.

### Git referansı bulunamadı

```text
error: Git reference does not resolve to a commit
```

Commit hash’ini, tag’i veya branch adını kontrol edin:

```bash
git log --oneline -10
git branch --all
git tag
```

### Geçersiz alias

Alias değeri `mevcut=ortak-isim` biçiminde olmalıdır:

```bash
gitpulse authors --alias "dev@example.com=Developer"
```

### Analiz sonucu boş

Include, exclude ve uzantı filtrelerinin birlikte tüm dosyaları elemediğini kontrol edin. Geçici olarak filtreleri kaldırarak deneyin:

```bash
gitpulse code --include-generated --no-ignore
```

## 18. Geliştirme ve doğrulama

Kaynak kod üzerinde çalışırken:

```bash
npm run dev -- code
```

TypeScript derlemesini ve tüm testleri çalıştırmak için:

```bash
npm run check
```

Yalnızca testleri çalıştırmak için:

```bash
npm test
```

Yalnızca derleme yapmak için:

```bash
npm run build
```
