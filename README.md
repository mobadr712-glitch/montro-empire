# 🏙️ MONTRO EMPIRE

لعبة محاكاة عقارية ثلاثية الأبعاد (Three.js). اللعبة نفسها ملف واحد `index.html` بدون build.

## اللعبة (جاهزة)
4 مدن، فيلا/برج/مول/قصر/كمبوند، قروض وإفلاس، أحداث سوق، إنجازات، صوت، ناس وعربيات، ليل ونهار، حفظ تلقائي، تكبير بالإصبعين.

## السيرفر (`server/`، بدون dependencies)
حسابات + حفظ سحابي + ليدربورد + سوق أراضي. كل حسابات الفلوس بتتم على السيرفر.

```
cd server && npm test     # 8 اختبارات
npm start                 # PORT, ALLOW_ORIGIN, DATA_FILE
```

| Endpoint | الوصف |
|---|---|
| `POST /api/register {name}` | يرجّع `id` و `token` (احفظه، مش هيتعرض تاني) |
| `GET /api/state` | حالتك (Bearer token) |
| `POST /api/action` | `unlock buy build upgrade sell loan repay list delist buyListing` |
| `GET /api/leaderboard` · `GET /api/market` | عام |

## حالة المشروع
- ✅ العميل (اللعبة) مستقل ويشتغل بدون سيرفر
- ✅ السيرفر + الاختبارات + Docker + CI
- ⏳ ربط العميل بالسيرفر (تسجيل دخول + نداءات الـ API)
- ⏳ الكمبوندات والأحداث على السيرفر
- ⏳ تقسيم العميل لملفات (Vite) و `InstancedMesh`
