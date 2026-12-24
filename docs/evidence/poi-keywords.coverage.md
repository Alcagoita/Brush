# Everyday place vocabulary review

Run `node --experimental-strip-types scripts/draft-poi-keywords.mjs` from the repository root to regenerate the [review table](poi-keywords.draft.md). The input groups are original bilingual examples, including controls for places where the existing rule already works. The report compares the review examples with the rules in the current checkout. The app reads only the rules. A place type describes where an errand could be done. It does not guarantee stock.

## Sources and scope

- [Portugal’s essential food basket, article 2](https://files.diariodarepublica.pt/gratuitos/1s/2023/04/07400.pdf#page=2) helped identify staples, fresh produce, dairy, fish and meat. For example, rice can be bought in a supermarket or a mini-market.
- [UK consumer basket, 2025](https://www.ons.gov.uk/economy/inflationandpriceindices/articles/ukconsumerpriceinflationbasketofgoodsandservices/2025) prompted checks beyond food, including household goods, transport and personal services.
- [Google product categories](https://www.google.com/basepages/producttype/taxonomy.en-US.txt) served as a checklist for the groups below. No external taxonomy, retailer inventory or private task data is included.

## Coverage and gaps

Group | Examples or reason for omission
--- | ---
Food, beverages and tobacco | Groceries, fresh food counters, café orders and rolling papers. Ground coffee and tea bags distinguish groceries from drinks.
Home and garden | Cleaning products, kitchen supplies and cut flowers. Furniture and appliances need a more specific shop match.
Health, personal care and baby supplies | Medicines, toiletries, nappies and baby formula. No symptoms used to infer a destination.
Animals and pet supplies | Pet care and boarding. Pet food already has a shop rule. Specialist supplies need a shop kind.
Apparel, luggage and accessories | Alterations, shoe repairs and luggage storage. A bag alone gives no indication of purchase, repair or storage.
Electronics, hardware, office supplies, toys and books | Phone repairs and explicit shop kinds. No bare product names that would send someone to an arbitrary shop.
Sport, arts and entertainment | Activities and venues. Equipment, instruments, cameras and games need a more specific seller.
Vehicles and parts | Fuel, charging, washing and rental. No mechanic or parts supplier inferred from a motoring paperwork service.
Business supplies, software, subscriptions and specialist equipment | No reliable everyday physical destination in this catalogue.

## Review decisions

Use one common expression per concept. Keep a longer expression where the shorter one suggests another errand. For example, Portuguese “pasta” can mean a folder, so the draft uses “esparguete”. Accent folding already handles unaccented input. Shared items offer a choice of places. A destination named directly in a task needs no extra spelling or phrase.

The Portuguese review narrowed ambiguous phrases such as “mel” to “comprar mel” and kept nail services specific. “Atestar o carro” distinguishes fuel from filling a water tank. Restaurant and shop tasks retain their cuisine and shop kind checks.

The Quick Add regression suite checks one English and one Portuguese task for each catalogue type without using the classifier. For example, “Go to a museum” and “Ir a um museu” both suggest Museum. The rule tests separately check each term and each set of alternatives in the review table.
