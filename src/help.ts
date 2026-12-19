export const detailedHelp = String.raw`
AYRINTILI KOMUT REHBERİ

  GitPulse iki farklı veri türünü bir araya getirir:

  1. Snapshot analizi
     Dosyaların o andaki içeriğini tarar; dil, dosya, fiziksel satır,
     boş satır, yorum satırı ve kod satırı sayılarını hesaplar.

  2. Git analizi
     Commit geçmişini git log üzerinden, mevcut kod sahipliğini git blame
     üzerinden ve iki commit arasındaki farkı Git nesneleri üzerinden okur.

  En kısa kullanım:

    gitpulse                         Kod ve yazar özetini göster
    gitpulse code                    Yalnızca kod tabanı özetini göster
    gitpulse authors                 Yalnızca yazar ve sahiplik analizi
    gitpulse files                   Her dosyayı ayrı satırda göster
    gitpulse commit HEAD             Seçili commit katkısını incele
    gitpulse commits --last 10       Son 10 commit'i toplu analiz et
    gitpulse compare HEAD~1 HEAD     Son iki snapshot'ı karşılaştır

KOMUTLAR

  all
    Varsayılan komuttur. Dil bazlı kod özetini ve yazar analizini peş peşe
    gösterir. Dizin Git deposu değilse kod analizi yine çalışır; yazar bölümü
    atlanır ve bir uyarı oluşturulur.

    Örnekler:
      gitpulse
      gitpulse all
      gitpulse all --ext ts,tsx --format json
      gitpulse all --cwd ../baska-proje

  code
    Mevcut çalışma ağacındaki dosyaları analiz eder. Her dil için dosya,
    toplam fiziksel satır, boş satır, yorum satırı ve kod satırı sayılarını
    verir. Git deposu gerektirmez.

    Örnekler:
      gitpulse code
      gitpulse code --ext py
      gitpulse code --include "src/**"
      gitpulse code -i "*.ts,*.tsx" -e "*.test.ts,*.spec.ts"
      gitpulse code --format md > kod-raporu.md

  authors
    Aktif filtrelere uyan dosyalar için tarihsel katkıyı ve mevcut kod
    sahipliğini hesaplar. Git deposu gerektirir.

    Tarihsel bölüm:
      - Commit sayısı git log kayıtlarından gelir.
      - Added ve Removed değerleri git log --numstat çıktısından gelir.
      - Bir commit yalnızca filtreye uyan en az bir dosyayı değiştirmişse
        yazarın commit toplamına eklenir.
      - --since ve --until yalnızca bu tarihsel bölümü sınırlar.

    Sahiplik bölümü:
      - Active code mevcut snapshot için git blame sonucundan gelir.
      - Boş ve yalnızca yorum içeren satırlar sahiplik hesabına katılmaz.
      - Share, yazarın tüm aktif kod satırları içindeki oranıdır.
      - Language ownership, yazarın her dildeki satırlarını ve o dilin yüzde
        kaçına sahip olduğunu gösterir.
      - Commitlenmemiş satırlar Uncommitted adıyla gösterilebilir.

    Örnekler:
      gitpulse authors
      gitpulse authors --since "2026-01-01"
      gitpulse authors --since "2 weeks ago" --until "yesterday"
      gitpulse authors --ext go,rs --format json
      gitpulse authors --alias "old@example.com=Ayşe Yılmaz"

  files
    Her desteklenen metin dosyasını ayrı satırda listeler. Büyük depolarda
    çıktı uzun olabilir; JSON çıktısı ve filtreler kullanışlıdır. Git deposu
    gerektirmez.

    Örnekler:
      gitpulse files
      gitpulse files --include "src/**" --ext ts,tsx
      gitpulse files --format json > dosyalar.json

  commit [ref]
    Tek bir commit'in kim tarafından, ne zaman ve hangi mesajla oluşturulduğunu;
    kaç dosya ve satır değiştirdiğini; dil ve dosya bazındaki katkısını inceler.
    Ref verilmezse HEAD kullanılır. Commit hash'i, branch, tag ve HEAD~N gibi
    Git referansları kabul edilir. Yalnızca rakam verilen değerler sıra numarası
    sayılır: 1 = HEAD, 2 = HEAD~1, 3 = HEAD~2 ve devamı.

    Katkı özeti:
      - Changed files, commit'in değiştirdiği filtrelenmiş dosya sayısıdır.
      - Added ve Removed, Git numstat satır hareketleridir.
      - Churn, Added + Removed toplamıdır ve değişiklik hacmini gösterir.
      - Net, Added - Removed değeridir.
      - Code/Comment/Blank delta, commit snapshot'ı ile ilk parent snapshot'ının
        fiziksel SLOC farkıdır.
      - Language impact, bu değerleri dil bazında ayırır.
      - Changed files bölümü her dosyanın added/removed/churn/net değerini verir.

    Root commit boş Git ağacıyla karşılaştırılır. Merge commit ilk parent ile
    karşılaştırılır ve rapora açıklayıcı uyarı eklenir.

    commit komutuna çoklu seçim seçeneği verilirse otomatik olarak toplu commit
    analizi çalışır. Aşağıdaki iki kullanım eşdeğerdir:
      gitpulse commit --last 10
      gitpulse commits --last 10

    Benzer biçimde commit --first, commit --all, commit --from/--to ve birden
    fazla positional ref de toplu rapora yönlendirilir.

    Örnekler:
      gitpulse commit
      gitpulse commit HEAD
      gitpulse commit HEAD~3
      gitpulse commit abc123
      gitpulse commit 83
      gitpulse commit v2.0.0
      gitpulse commit HEAD --ext ts,tsx
      gitpulse commit HEAD -i "src/**" -e "test/**"
      gitpulse commit HEAD --format json
      gitpulse commit HEAD -f md > commit-inceleme.md

  commits [ref...]
    Bir commit kümesini toplu analiz eder. Hiç seçim verilmezse son 10 commit
    incelenir. Toplam katkı, yazar dağılımı, dil etkisi, commit listesi ve uç
    değer sıralamaları birlikte gösterilir.

    Seçim yöntemleri:
      gitpulse commits                    Son 10 commit (varsayılan)
      gitpulse commits --last 25          En yeni 25 commit
      gitpulse commits --first 10         Depodaki ilk 10 commit
      gitpulse commits --all              Erişilebilen bütün commitler
      gitpulse commits --all-commits      --all ile aynı
      gitpulse commits abc123 def456      Yalnızca verilen commitler
      gitpulse commits 1 5 10             HEAD sırasıyla seçilen commitler
      gitpulse commits --from v1 --to v2  İki uç dahil ancestry aralığı

    Tekil commit yazımı da aynı seçim seçeneklerini kabul eder:
      gitpulse commit --last 10
      gitpulse commit --first 10
      gitpulse commit --all
      gitpulse commit --from v1 --to v2

    --last, --first ve --all varsayılan olarak HEAD geçmişinde çalışır.
    Başka bir branch/tag ucunu seçmek için --at kullanılır:
      gitpulse commits --last 20 --at origin/main
      gitpulse commits --first 5 --at release/2.x
      gitpulse commits --all --at feature/payment

    Aralık analizi başlangıç ve bitiş commit'lerini dahil eder. Başlangıç
    commit'i bitiş commit'inin ancestor'ı olmalıdır. --to verilmezse HEAD
    kullanılır:
      gitpulse commits --from v1.0.0 --to v2.0.0
      gitpulse commits --from abc123

    Her toplu raporda aşağıdaki sıralamalar bulunur:
      - En çok satır eklenen commitler
      - En çok satır silinen commitler
      - En yüksek churn değerine sahip commitler
      - En fazla dosya değiştiren commitler
      - En büyük fiziksel kod büyümesini yapan commitler
      - En büyük fiziksel kod küçülmesini yapan commitler

    Sıralamalarda varsayılan olarak ilk 5 kayıt gösterilir. Değiştirmek için:
      gitpulse commits --last 100 --top 10

    Normal rapor commit özetlerini gösterir. Her commit'in bütün dosya
    kırılımını eklemek için --details kullanılır:
      gitpulse commits --last 10 --details

    Filtre, alias ve çıktı biçimleri toplu analize de uygulanabilir:
      gitpulse commits --last 20 --ext ts,tsx
      gitpulse commits --from v1 --to v2 -i "src/**" -e "test/**"
      gitpulse commits --last 50 --alias "old@mail=Ortak Ad"
      gitpulse commits --first 10 -f json
      gitpulse commits --all -f md > tum-gecmis.md

  compare <from-ref> [to-ref]
    İki Git snapshot'ını çalışma ağacını değiştirmeden karşılaştırır. from-ref
    zorunludur; to-ref verilmezse HEAD kullanılır. Commit hash'i, branch adı,
    tag veya HEAD~N gibi Git tarafından çözülebilen referanslar kabul edilir.

    Üretilen değerler:
      - Git diff'e göre değişen dosya sayısı
      - Eklenen ve silinen metin satırları
      - Her dilin önceki ve sonraki dosya/kod değerleri
      - Dosya, kod, yorum ve boş satır deltaları
      - Tüm desteklenen dillerin toplam farkı

    Snapshot'lar git show ve git ls-tree ile okunur. Checkout, branch değişimi
    veya çalışma ağacına yazma işlemi yapılmaz.

    Sayısal sıra numaraları da karşılaştırılabilir. Örneğin 10. en yeni commit
    ile HEAD'i karşılaştırmak için:
      gitpulse compare 10 1

    Örnekler:
      gitpulse compare HEAD~1 HEAD
      gitpulse compare HEAD~20
      gitpulse compare v1.0.0 v2.0.0
      gitpulse compare main feature/payment
      gitpulse compare abc123 def456 --ext ts,tsx
      gitpulse compare main release -i "src/**" -e "test/**"
      gitpulse compare v1 v2 --format md > degisim.md

DOSYA SEÇİMİ VE FİLTRE SIRASI

  Aynı filtre politikası code, files, authors ve compare tarafından kullanılır.
  İşlem sırası şöyledir:

  1. Dosya keşfi yapılır.
  2. --include verilmişse yalnızca eşleşen yollar tutulur.
  3. --ext verilmişse yalnızca belirtilen uzantılar tutulur.
  4. --exclude ile eşleşen yollar çıkarılır.
  5. Generated filtresi etkinse bağımlılıklar ve üretilmiş dosyalar çıkarılır.

  Exclude kuralları include kurallarından sonra çalıştığı için kazanır.
  .git dizini her durumda hariçtir.

  --include, -i <globlar>
    Virgülle ayrılmış glob desenleri kabul eder. Bir yolun tutulması için
    desenlerden en az biriyle eşleşmesi yeterlidir.

    Örnekler:
      -i "src/**"
      -i "*.ts,*.tsx"
      -i "apps/web/**,packages/shared/**"

    İçinde / olmayan desenler tüm dizinlerdeki dosya adlarıyla eşleşebilir.
    Bu nedenle *.ts, src/main.ts gibi iç içe yolları da seçer.

  --exclude, -e <globlar>
    Virgülle ayrılmış glob desenleri kabul eder. Eşleşen dosyalar sonuçtan
    çıkarılır.

    Örnekler:
      -e "test/**,fixtures/**"
      -e "*.spec.ts,*.test.ts"
      -e "src/generated/**"

  --ext <uzantılar>
    Virgülle ayrılmış uzantılar kabul eder. Başındaki nokta isteğe bağlıdır.
    Karşılaştırma büyük/küçük harfe duyarlı değildir.

    Eşdeğer örnekler:
      --ext ts,tsx,js
      --ext .ts,.tsx,.js

  --no-ignore
    Varsayılan dosya keşfinde kullanılan .gitignore davranışını kapatır.
    Git deposunda normal keşif, tracked ve untracked fakat ignore edilmeyen
    dosyaları kullanır. Git dışındaki dizinlerde kök .gitignore uygulanır.

  --exclude-generated
    Generated ve dependency filtresini açıkça etkinleştirir. Bu davranış
    zaten varsayılandır.

  --include-generated
    Generated, dependency, lockfile ve build çıktılarının otomatik elenmesini
    kapatır. Açık --exclude desenleri yine uygulanır.

    Yaygın otomatik exclusions:
      node_modules, vendor, dist, build, coverage, .next, .nuxt, target,
      __pycache__, venv, .venv, lockfile'lar, *.min.js, *.min.css ve yaygın
      generated dosya adları.

    --include-generated ve --exclude-generated birlikte kullanılamaz.

GIT TARİHİ SEÇENEKLERİ

  --since <tarih>
    Yalnızca authors komutunun commit, Added ve Removed metriklerinin başlangıç
    tarihini belirler. Git'in kabul ettiği mutlak veya göreli tarih ifadeleri
    kullanılabilir.

    Örnekler:
      --since "2026-01-01"
      --since "2 weeks ago"
      --since "yesterday"

  --until <tarih>
    Tarihsel yazar analizinin bitiş tarihini belirler.

    Örnekler:
      --until "2026-06-30"
      --until "last monday"

  Bu seçenekler blame sahipliğini veya compare snapshot'larını değiştirmez.

COMMIT KÜMESİ SEÇENEKLERİ

  Bu seçenekler yalnızca commits komutunda kullanılır. Positional ref listesi,
  --last, --first, --all ve --from seçimleri birbirine alternatif yöntemlerdir;
  aynı çağrıda yalnızca biri kullanılabilir.

  --last <sayı>          Seçilen uçtaki en yeni N commit
  --first <sayı>         Seçilen uçtan erişilen en eski N commit
  --all                  Seçilen uçtan erişilebilen bütün commitler
  --all-commits          --all için açık isimli eşdeğer
  --from <ref>           Dahil aralık başlangıcı
  --to <ref>             Dahil aralık bitişi; varsayılan HEAD
  --at <ref>             last/first/all için geçmiş ucu; varsayılan HEAD
  --top <sayı>           Her uç değer sıralamasındaki kayıt; varsayılan 5
  --details              Commit başına değişen dosya tablolarını da göster

  --all büyük depolarda uzun sürebilir; her commit'in Git ve SLOC etkisi ayrı
  hesaplanır. Önce --last ile daha küçük bir aralık denemek yararlı olabilir.

GIT REF VE SAYISAL COMMIT NUMARALARI

  GitPulse önce verilen değeri normal Git ref olarak çözmeye çalışır. Branch,
  tag, tam/kısa hash veya HEAD~N kullanılabilir. Normal ref bulunamaz ve değer
  yalnızca rakamlardan oluşursa HEAD'den geriye doğru sıra numarası kabul edilir:

    1     HEAD, yani en yeni commit
    2     HEAD~1, yani ikinci en yeni commit
    10    HEAD'den geriye doğru onuncu commit
    83    HEAD'den geriye doğru seksen üçüncü commit

  Örnekler:
    gitpulse commit 1
    gitpulse commit 83
    gitpulse commits 1 5 10 20
    gitpulse compare 10 1
    gitpulse commits --from 83 --to 1

  Girilen sayı commit sayısından büyükse GitPulse depodaki toplam commit
  sayısını ve geçerli 1..N aralığını hata mesajında gösterir.

YAZAR ALIAS KURALLARI

  --alias <kaynak=ortak-ad>
    Bir Git yazar adını veya e-posta adresini ortak bir görünen ada dönüştürür.
    Seçenek birden fazla kez verilebilir. Eşleşme büyük/küçük harfe duyarsızdır.

    Örnek:
      gitpulse authors \
        --alias "ali@eski.example=Ali Veli" \
        --alias "Ali V.=Ali Veli"

    Sol taraf Git'teki mevcut ad/e-posta, sağ taraf raporda kullanılacak addır.
    Proje çapındaki kalıcı alias'lar .gitpulserc.json içine yazılabilir.

ÇIKTI BİÇİMLERİ

  --format table  veya  -f table
    İnsan tarafından terminalde okunmak üzere çerçeveli tablo üretir.
    Varsayılan biçimdir. Uyarılar stderr akışına yazılır.

  --format json  veya  -f json
    Otomasyon ve CI kullanımı için JSON üretir. Uyarılar JSON içindeki warnings
    alanında bulunur. stdout doğrudan dosyaya veya başka bir programa
    yönlendirilebilir.

    Örnek:
      gitpulse all -f json > gitpulse.json
      gitpulse compare HEAD~1 HEAD -f json | jq '.total.delta'

  --format md  veya  -f md
    README, pull request veya arşivlenebilir raporlar için Markdown üretir.

    Örnek:
      gitpulse code -f md > code-metrics.md
      gitpulse compare v1 v2 -f md > release-diff.md

YAPILANDIRMA DOSYASI

  GitPulse, --cwd ile seçilen dizinin kökündeki .gitpulserc.json dosyasını
  otomatik okur.

  Tam örnek:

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

  Alanlar:
    include             string[]   Varsayılan include globları
    exclude             string[]   Varsayılan exclude globları
    extensions          string[]   Varsayılan dosya uzantıları
    excludeGenerated    boolean    Generated filtresinin varsayılan durumu
    aliases             object     Ad/e-posta -> ortak ad eşlemeleri
    defaultFormat       string     table, json veya md

  Komut satırında verilen include, exclude, ext ve format değerleri config
  karşılıklarının yerine geçer. CLI alias'ları config alias'larıyla birleştirilir;
  aynı anahtarda CLI değeri kazanır.

METRİKLERİN TAM ANLAMI

  Lines
    Dosyadaki fiziksel satır sayısıdır. Mantıksal ifade veya statement sayısı
    değildir.

  Blank
    Yalnızca whitespace içeren fiziksel satırlardır. Bir yorum bloğu içindeki
    boş görünümlü satır yorum olarak sınıflandırılabilir.

  Comment
    Yalnızca yorum içeren satırlardır. Dilin line comment ve block comment
    kuralları kullanılır.

  Code
    Kod içeren fiziksel satırlardır. Aynı satırda kod ve yorum varsa satır Code
    olarak sayılır.

  Added / Removed
    Git numstat tarafından raporlanan tarihsel satır hareketleridir. Mevcut kod
    hacmini veya net değişimi tek başına ifade etmez.

  Active code
    Mevcut snapshot'ta boş/yorum olmayan ve git blame ile yazara bağlanan kod
    satırlarıdır. İlk yazarı değil, Git'in gösterdiği son değiştiriciyi temsil
    eder.

  Share
    Bir yazarın Active code değerinin tüm yazarların Active code toplamına
    oranıdır.

  Compare delta
    to snapshot değerinden from snapshot değeri çıkarılarak hesaplanır.
    Pozitif değer artışı, negatif değer azalışı gösterir.

  Diff additions/removals ile SLOC deltası farklı olabilir. Örneğin tek bir
  satırın değiştirilmesi Git diff'te +1/-1 üretirken toplam Code değeri aynı
  kalabilir.

DİL ALGILAMA VE DOSYA DAVRANIŞI

  Dil algılama dosya adı, uzantı ve bazı uzantısız scriptlerde shebang üzerinden
  yapılır. Yaygın JavaScript/TypeScript, web, sistem, scripting, JVM, veri ve
  yapılandırma formatları desteklenir.

  Binary dosyalar SLOC analizinden atlanır. Bilinmeyen uzantılar tahmin edilmez
  ve kod metriklerine eklenmez. Okunamayan dosyalar tüm analizi durdurmak yerine
  warnings alanına eklenir.

GIT DEPOSU OLMAYAN DİZİNLER

  code       Çalışır.
  files      Çalışır.
  all        Kod analizi çalışır; yazar analizi uyarıyla atlanır.
  authors    Hata koduyla sonlanır.
  commit     Hata koduyla sonlanır.
  commits    Hata koduyla sonlanır.
  compare    Hata koduyla sonlanır.

ÇALIŞMA DİZİNİ

  --cwd <dizin>
    İncelenecek dizini belirler. Göreli yollar mevcut terminal dizinine göre
    çözülür. Config dosyası bu hedef dizinden okunur.

    Örnekler:
      gitpulse code --cwd ../api
      gitpulse authors --cwd /home/user/projects/web
      gitpulse compare v1 HEAD --cwd ../service

SIK KULLANILAN SENARYOLAR

  Yalnızca üretim TypeScript kodu:
    gitpulse code --ext ts,tsx -e "*.test.ts,*.spec.ts,test/**"

  Son 90 günün backend katkıları:
    gitpulse authors --since "90 days ago" -i "src/backend/**"

  İki release arasındaki Go kod farkı:
    gitpulse compare v2.3.0 v2.4.0 --ext go

  Monorepo içindeki tek uygulama:
    gitpulse all -i "apps/admin/**" -e "apps/admin/generated/**"

  CI için makine tarafından okunabilir rapor:
    gitpulse all -f json > artifacts/gitpulse.json

  Pull request'e eklenecek Markdown değişim raporu:
    gitpulse compare origin/main HEAD -f md > gitpulse-diff.md

  Ignore edilmiş vendor kodunu geçici olarak dahil etme:
    gitpulse code --no-ignore --include-generated -i "vendor/**"

HATA DURUMLARI VE ÇIKIŞ KODLARI

  0   Komut ve analiz başarıyla tamamlandı.
  1   Geçersiz seçenek, config hatası, bulunamayan dizin, Git gereksinimi,
      çözülemeyen ref veya başka bir çalışma hatası oluştu.

  Sık çözümler:

  "is not inside a Git repository"
    authors/compare komutunu doğru depoda çalıştırın veya --cwd kullanın.

  "Git reference does not resolve to a commit"
    Referansı git rev-parse --verify <ref> ile kontrol edin. Remote branch için
    gerekirse önce git fetch çalıştırın ve origin/main gibi tam adı kullanın.

  Boş rapor
    Include, ext ve exclude filtrelerinin tüm dosyaları elemediğini kontrol
    edin. Teşhis için filtreleri kaldırıp code komutunu yeniden çalıştırın.

  Beklenmeyen yazar ayrımı
    Aynı kişinin farklı Git adlarını/e-postalarını --alias veya config aliases
    ile birleştirin.

  Çok büyük çıktı
    files yerine code kullanın, kapsamı --include/--ext ile daraltın veya JSON
    çıktısını bir dosyaya yönlendirin.

USAGE / KAPSAMLI KULLANIM ÖRNEKLERİ

  Aşağıdaki örnekler doğrudan kopyalanıp uyarlanabilir. Glob ve tarih
  ifadelerini shell tarafından değiştirilmemeleri için tırnak içinde yazmak
  önerilir.

  Temel analiz

    # Varsayılan kod + yazar raporu
    gitpulse

    # Aynı raporu açık komutla çalıştır
    gitpulse all

    # Yalnızca dil bazlı kod özeti
    gitpulse code

    # Yalnızca yazar ve sahiplik özeti
    gitpulse authors

    # Her dosyayı ayrı göster
    gitpulse files

    # Başka bir klasörü mevcut dizinden analiz et
    gitpulse code --cwd ../backend

    # Mutlak yoldaki projeyi analiz et
    gitpulse all --cwd /home/user/projects/platform

    # Yardımı kısa seçenekle aç
    gitpulse -h

    # Yardımı uzun seçenekle aç
    gitpulse --help

    # Help komut alias'ını kullan
    gitpulse help

  Dil ve uzantı seçimi

    # Yalnızca TypeScript
    gitpulse code --ext ts

    # TypeScript ve TSX
    gitpulse code --ext ts,tsx

    # JavaScript ailesi
    gitpulse code --ext js,jsx,mjs,cjs

    # Python dosyaları
    gitpulse code --ext py,pyw

    # Go ve Rust dosyalarını birlikte karşılaştır
    gitpulse code --ext go,rs

    # Web arayüzü dosyaları
    gitpulse code --ext html,css,scss,js,ts,jsx,tsx

    # SQL migration hacmi
    gitpulse code --ext sql

    # Yapılandırma dosyaları
    gitpulse files --ext json,yaml,yml,toml

    # Noktalı uzantı biçimi de kabul edilir
    gitpulse code --ext .java,.kt,.kts

  Include örnekleri

    # src altındaki her şey
    gitpulse code --include "src/**"

    # Kısa seçenekle src altındaki her şey
    gitpulse code -i "src/**"

    # Her dizindeki TS ve TSX dosyaları
    gitpulse code -i "*.ts,*.tsx"

    # Monorepo içindeki iki package
    gitpulse code -i "packages/core/**,packages/api/**"

    # Uygulama ve ortak kütüphane
    gitpulse all -i "apps/web/**,packages/shared/**"

    # Yalnızca migration dizinleri
    gitpulse files -i "**/migrations/**"

    # Bir modülün yazarları
    gitpulse authors -i "src/modules/payment/**"

    # Bütün Dockerfile dosyaları
    gitpulse files -i "Dockerfile"

  Exclude örnekleri

    # Test dizinlerini çıkar
    gitpulse code -e "test/**,tests/**"

    # Unit test dosyalarını çıkar
    gitpulse code -e "*.test.ts,*.spec.ts"

    # Fixture ve snapshot dosyalarını çıkar
    gitpulse code -e "fixtures/**,__snapshots__/**"

    # Generated API istemcisini çıkar
    gitpulse code -e "src/generated/**"

    # Migration dosyalarını çıkar
    gitpulse authors -e "**/migrations/**"

    # Birden fazla build dizinini açıkça çıkar
    gitpulse files -e "dist/**,build/**,.next/**"

    # Include ve exclude'u beraber kullan
    gitpulse code -i "src/**" -e "src/generated/**,*.test.ts"

    # Üretim kodunu yaklaşık olarak seç
    gitpulse all -i "src/**" -e "test/**,*.spec.ts,*.test.ts,fixtures/**"

  Ignore ve generated davranışı

    # .gitignore'u yok say
    gitpulse code --no-ignore

    # Dependency ve generated dosyaları dahil et
    gitpulse code --include-generated

    # İki davranışı beraber kapat
    gitpulse code --no-ignore --include-generated

    # Ignore edilmiş tek bir vendor alanını incele
    gitpulse code --no-ignore --include-generated -i "vendor/**"

    # Generated elemesini açıkça etkin tut
    gitpulse all --exclude-generated

    # node_modules içinde belirli package'ı incele
    gitpulse code --no-ignore --include-generated -i "node_modules/example/**"

  Yazar ve tarih analizi

    # Tüm Git geçmişi
    gitpulse authors

    # Belirli tarihten sonrası
    gitpulse authors --since "2026-01-01"

    # Belirli tarihe kadar
    gitpulse authors --until "2026-06-30"

    # Kapalı tarih aralığı
    gitpulse authors --since "2026-01-01" --until "2026-06-30"

    # Son iki hafta
    gitpulse authors --since "2 weeks ago"

    # Son 90 gün
    gitpulse authors --since "90 days ago"

    # Dün ile bugün arası
    gitpulse authors --since "yesterday" --until "today"

    # Son ayın TypeScript katkıları
    gitpulse authors --since "1 month ago" --ext ts,tsx

    # Backend ekibinin Go dosyaları
    gitpulse authors -i "services/backend/**" --ext go

    # Test katkılarını hariç tut
    gitpulse authors -e "test/**,tests/**,*.spec.ts"

    # Tarihli JSON raporu
    gitpulse authors --since "2026-01-01" -f json

    # Tarihli Markdown raporu
    gitpulse authors --since "30 days ago" -f md > authors-30d.md

  Alias örnekleri

    # E-posta adresini ortak adla birleştir
    gitpulse authors --alias "dev@example.com=Deniz Kaya"

    # Eski kullanıcı adını ortak adla birleştir
    gitpulse authors --alias "denizk=Deniz Kaya"

    # Birden fazla kimliği aynı kişide birleştir
    gitpulse authors \
      --alias "dev@example.com=Deniz Kaya" \
      --alias "deniz@work.example=Deniz Kaya" \
      --alias "D. Kaya=Deniz Kaya"

    # Alias ve tarih filtresini birlikte kullan
    gitpulse authors --since "1 year ago" --alias "dkaya=Deniz Kaya"

    # Alias sonucunu JSON al
    gitpulse authors --alias "old@mail.example=Yeni Ad" -f json

  Seçili commit inceleme örnekleri

    # Güncel commit'i incele
    gitpulse commit

    # HEAD'i açıkça incele
    gitpulse commit HEAD

    # Üç commit önceki değişikliği incele
    gitpulse commit HEAD~3

    # Kısa commit hash'iyle incele
    gitpulse commit a1b2c3d

    # HEAD'den geriye doğru 83. commit'i incele
    gitpulse commit 83

    # Tag'in gösterdiği commit'i incele
    gitpulse commit v2.0.0

    # Branch ucundaki commit'i incele
    gitpulse commit feature/payment

    # Yalnızca TypeScript etkisini incele
    gitpulse commit HEAD --ext ts,tsx

    # Yalnızca src altındaki katkıyı incele
    gitpulse commit HEAD -i "src/**"

    # Test dosyalarını katkıdan çıkar
    gitpulse commit HEAD -e "test/**,*.spec.ts,*.test.ts"

    # Tek modüldeki commit etkisi
    gitpulse commit HEAD -i "src/modules/payment/**"

    # Commit incelemesini JSON üret
    gitpulse commit HEAD -f json

    # Commit incelemesini Markdown üret
    gitpulse commit HEAD -f md > commit-report.md

    # JSON içinden churn değerini al
    gitpulse commit HEAD -f json | jq '.churn'

    # JSON içinden kod deltasını al
    gitpulse commit HEAD -f json | jq '.codeDelta'

    # En çok değişen ilk beş dosyayı al
    gitpulse commit HEAD -f json | jq '.files[:5]'

  Çoklu commit ve geçmiş analizi örnekleri

    # Varsayılan son 10 commit
    gitpulse commits

    # Son commit
    gitpulse commits --last 1

    # Son 10 commit
    gitpulse commits --last 10

    # Son 50 commit
    gitpulse commits --last 50

    # Deponun ilk commit'i
    gitpulse commits --first 1

    # İlk 10 commit
    gitpulse commits --first 10

    # HEAD'den erişilebilen bütün geçmiş
    gitpulse commits --all

    # Açık isimli all seçeneği
    gitpulse commits --all-commits

    # Origin main üzerindeki son 25 commit
    gitpulse commits --last 25 --at origin/main

    # Release branch'inin ilk 5 commit'i
    gitpulse commits --first 5 --at release/2.x

    # Belirli iki commit'i seç
    gitpulse commits abc123 def456

    # Belirli dört commit'i seç
    gitpulse commits abc123 def456 012abc 345def

    # Sayısal sırayla 1., 5., 10. ve 20. commitleri seç
    gitpulse commits 1 5 10 20

    # Başlangıç ve bitiş dahil aralık
    gitpulse commits --from v1.0.0 --to v2.0.0

    # Başlangıçtan HEAD'e kadar
    gitpulse commits --from v2.0.0

    # Son 100 committe ilk 10 uç değer
    gitpulse commits --last 100 --top 10

    # Son 20 commitin her dosya detayını göster
    gitpulse commits --last 20 --details

    # İlk 10 commitin ayrıntılı Markdown raporu
    gitpulse commits --first 10 --details -f md > first-10.md

    # Bütün geçmişi JSON üret
    gitpulse commits --all -f json > all-commits.json

    # Yalnızca TypeScript etkisiyle son 30 commit
    gitpulse commits --last 30 --ext ts,tsx

    # Yalnızca bir modülün geçmişi
    gitpulse commits --last 50 -i "src/modules/payment/**"

    # Test dosyalarını geçmiş analizinden çıkar
    gitpulse commits --last 50 -e "test/**,*.spec.ts,*.test.ts"

    # Release aralığını kaynak kodla sınırla
    gitpulse commits --from v1 --to v2 -i "src/**"

    # Alias ile toplu yazar analizi
    gitpulse commits --last 100 --alias "old@mail.example=Deniz Kaya"

    # En çok ekleme yapılan commit'i JSON'dan al
    gitpulse commits --all -f json | jq '.rankings.mostAdded[0]'

    # En çok silme yapılan ilk 5 commit
    gitpulse commits --all -f json | jq '.rankings.mostRemoved'

    # En yüksek churn commit'i
    gitpulse commits --all -f json | jq '.rankings.highestChurn[0]'

    # En fazla dosya değiştiren commit
    gitpulse commits --all -f json | jq '.rankings.mostFilesChanged[0]'

    # En büyük kod büyümesini yapan commit
    gitpulse commits --all -f json | jq '.rankings.largestCodeGrowth[0]'

    # En büyük kod azaltımını yapan commit
    gitpulse commits --all -f json | jq '.rankings.largestCodeReduction[0]'

    # Seçimdeki toplam churn
    gitpulse commits --last 25 -f json | jq '.summary.churn'

    # Seçimdeki yazar katkıları
    gitpulse commits --last 25 -f json | jq '.authors'

    # Seçimdeki dil etkileri
    gitpulse commits --last 25 -f json | jq '.languages'

  Commit karşılaştırma temelleri

    # Önceki commit ile HEAD
    gitpulse compare HEAD~1 HEAD

    # İkinci ref verilmediğinde HEAD varsayılır
    gitpulse compare HEAD~1

    # Son 10 commitlik snapshot farkı
    gitpulse compare HEAD~10 HEAD

    # İki tam commit hash'i
    gitpulse compare a1b2c3d d4e5f6a

    # İki branch
    gitpulse compare main develop

    # Main ile feature branch
    gitpulse compare main feature/payment

    # Local branch ile remote branch
    gitpulse compare main origin/main

    # İki tag/release
    gitpulse compare v1.0.0 v2.0.0

    # Tag ile güncel HEAD
    gitpulse compare v2.1.0 HEAD

    # Merge öncesi ortak tabandan değişim
    gitpulse compare "$(git merge-base main HEAD)" HEAD

  Filtreli commit karşılaştırmaları

    # Yalnızca TypeScript değişimi
    gitpulse compare HEAD~10 HEAD --ext ts,tsx

    # Yalnızca Python değişimi
    gitpulse compare v1 v2 --ext py

    # Yalnızca src ağacı
    gitpulse compare main feature/api -i "src/**"

    # Tek servis
    gitpulse compare main HEAD -i "services/billing/**"

    # Testleri karşılaştırma dışında bırak
    gitpulse compare v1 v2 -e "test/**,tests/**"

    # Migration dışındaki SQL değişimi
    gitpulse compare HEAD~20 HEAD --ext sql -e "**/migrations/**"

    # Monorepo içinde frontend release farkı
    gitpulse compare web-v3 web-v4 -i "apps/web/**" --ext ts,tsx,css

    # Shared package farkı
    gitpulse compare main HEAD -i "packages/shared/**"

    # Generated dosyaları da karşılaştır
    gitpulse compare v1 v2 --include-generated

  Table, JSON ve Markdown

    # Açıkça terminal tablosu seç
    gitpulse code -f table

    # Kod özetini JSON dosyasına yaz
    gitpulse code -f json > code.json

    # Dosya listesini JSON dosyasına yaz
    gitpulse files -f json > files.json

    # Yazar raporunu JSON dosyasına yaz
    gitpulse authors -f json > authors.json

    # Commit farkını JSON dosyasına yaz
    gitpulse compare HEAD~1 HEAD -f json > compare.json

    # Kod özetini Markdown dosyasına yaz
    gitpulse code -f md > code.md

    # Yazar tablosunu Markdown dosyasına yaz
    gitpulse authors -f md > authors.md

    # Release farkını Markdown dosyasına yaz
    gitpulse compare v1 v2 -f md > release-comparison.md

    # JSON içinden toplam TypeScript kodunu jq ile al
    gitpulse code -f json | jq '.languages[] | select(.language == "TypeScript") | .code'

    # Compare JSON içinden toplam kod deltasını al
    gitpulse compare HEAD~1 HEAD -f json | jq '.total.delta.code'

    # Yazarları aktif satıra göre basit biçimde listele
    gitpulse authors -f json | jq -r '.authors[] | "\(.author): \(.activeLines)"'

  CI ve otomasyon örnekleri

    # CI artifact üret
    gitpulse all -f json > artifacts/gitpulse.json

    # PR branch'ini hedef branch ile karşılaştır
    gitpulse compare origin/main HEAD -f md > gitpulse-pr.md

    # Yalnızca uygulama kaynaklarını CI'da raporla
    gitpulse code -i "src/**" -e "*.test.ts" -f json > metrics.json

    # Release tagleri arasında rapor üret
    gitpulse compare "$PREVIOUS_TAG" "$CURRENT_TAG" -f json > release-metrics.json

    # Farklı çalışma dizinindeki checkout'u analiz et
    gitpulse all --cwd "$CI_PROJECT_DIR" -f json > gitpulse.json

    # JSON çıktısının geçerli olduğunu doğrula
    gitpulse code -f json | jq empty

    # Markdown raporunu build artifacts alanına yaz
    gitpulse compare origin/main HEAD -f md > artifacts/gitpulse-diff.md

  Monorepo örnekleri

    # Bütün monorepo
    gitpulse all

    # Tek uygulama
    gitpulse all -i "apps/mobile/**"

    # İki uygulama birlikte
    gitpulse code -i "apps/web/**,apps/admin/**"

    # Bütün package'lar, generated kod hariç
    gitpulse code -i "packages/**" -e "**/generated/**"

    # Tek servisin sahipliği
    gitpulse authors -i "services/auth/**"

    # İki release arasında tek package
    gitpulse compare release/1 release/2 -i "packages/core/**"

    # Frontend dilleriyle sınırla
    gitpulse code -i "apps/web/**" --ext ts,tsx,css,scss,html

    # Backend dilleriyle sınırla
    gitpulse code -i "services/**" --ext go,rs,py,sql

  Teşhis örnekleri

    # Hiç sonuç yoksa filtre olmadan dene
    gitpulse code

    # Ignore kurallarını kapatarak karşılaştır
    gitpulse code --no-ignore

    # Generated elemesini kapatarak karşılaştır
    gitpulse code --include-generated

    # Tüm otomatik elemeleri kapat
    gitpulse code --no-ignore --include-generated

    # Hedef dizini açıkça belirt
    gitpulse code --cwd "$(pwd)"

    # Ref'in Git tarafından çözüldüğünü kontrol et
    git rev-parse --verify HEAD~1

    # GitPulse compare komutunu aynı ref ile deneyerek snapshot'ı doğrula
    gitpulse compare HEAD HEAD

AYRINTILI DOKÜMANTASYON

  Proje içindeki kullanım-kılavuzu.md, README.md ve SPEC.md dosyalarında ek
  açıklamalar bulunur.
`;
