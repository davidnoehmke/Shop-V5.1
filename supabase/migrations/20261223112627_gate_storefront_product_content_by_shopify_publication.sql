-- Limit public product knowledge to products verified in Shopify's Online Store.
-- Initial seed contains only public Online Store product IDs. Private and missing IDs are not retained.
BEGIN;
SET LOCAL lock_timeout = '4s';
CREATE TABLE private.storefront_product_publications (
  product_gid text PRIMARY KEY REFERENCES public.storefront_product_content(product_gid) ON DELETE CASCADE,
  verified_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.storefront_product_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.storefront_product_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT (product_gid) ON TABLE private.storefront_product_publications TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE private.storefront_product_publications TO service_role;
CREATE POLICY "read published product membership through catalog policy"
  ON private.storefront_product_publications
  FOR SELECT TO anon, authenticated USING (true);
INSERT INTO private.storefront_product_publications(product_gid)
SELECT c.product_gid
FROM public.storefront_product_content c
JOIN (VALUES
  ('gid://shopify/Product/15447249781121'),
  ('gid://shopify/Product/15449526501761'),
  ('gid://shopify/Product/15449537905025'),
  ('gid://shopify/Product/15449537970561'),
  ('gid://shopify/Product/15450619347329'),
  ('gid://shopify/Product/15450619412865'),
  ('gid://shopify/Product/15451555496321'),
  ('gid://shopify/Product/15452641067393'),
  ('gid://shopify/Product/15453991043457'),
  ('gid://shopify/Product/15453993828737'),
  ('gid://shopify/Product/15491993436545'),
  ('gid://shopify/Product/15491993633153'),
  ('gid://shopify/Product/15491993829761'),
  ('gid://shopify/Product/15491994091905'),
  ('gid://shopify/Product/15491994124673'),
  ('gid://shopify/Product/15491994157441'),
  ('gid://shopify/Product/15493090836865'),
  ('gid://shopify/Product/15493090935169'),
  ('gid://shopify/Product/15493090967937'),
  ('gid://shopify/Product/15493091000705'),
  ('gid://shopify/Product/15493111710081'),
  ('gid://shopify/Product/15493128880513'),
  ('gid://shopify/Product/15493144248705'),
  ('gid://shopify/Product/15493150638465'),
  ('gid://shopify/Product/15493151064449'),
  ('gid://shopify/Product/15493151392129'),
  ('gid://shopify/Product/15493151785345'),
  ('gid://shopify/Product/15493152047489'),
  ('gid://shopify/Product/15493152670081'),
  ('gid://shopify/Product/15493153194369'),
  ('gid://shopify/Product/15493153718657'),
  ('gid://shopify/Product/15493154079105'),
  ('gid://shopify/Product/15493154537857'),
  ('gid://shopify/Product/15493467210113'),
  ('gid://shopify/Product/15501532430721'),
  ('gid://shopify/Product/15502367850881'),
  ('gid://shopify/Product/15505649926529'),
  ('gid://shopify/Product/15506090656129'),
  ('gid://shopify/Product/15506090819969'),
  ('gid://shopify/Product/15516050162049'),
  ('gid://shopify/Product/15516063203713'),
  ('gid://shopify/Product/15516068708737'),
  ('gid://shopify/Product/15516073132417'),
  ('gid://shopify/Product/15516078637441'),
  ('gid://shopify/Product/15516184740225'),
  ('gid://shopify/Product/15516187492737'),
  ('gid://shopify/Product/15516196176257'),
  ('gid://shopify/Product/15516196274561'),
  ('gid://shopify/Product/15516214231425'),
  ('gid://shopify/Product/15516214264193'),
  ('gid://shopify/Product/15516214296961'),
  ('gid://shopify/Product/15516215148929'),
  ('gid://shopify/Product/15516216394113'),
  ('gid://shopify/Product/15527453393281'),
  ('gid://shopify/Product/15527453426049'),
  ('gid://shopify/Product/15527453491585'),
  ('gid://shopify/Product/15530939482497'),
  ('gid://shopify/Product/15530941743489'),
  ('gid://shopify/Product/15530945118593'),
  ('gid://shopify/Product/15531422450049'),
  ('gid://shopify/Product/15531422482817'),
  ('gid://shopify/Product/15531422515585'),
  ('gid://shopify/Product/15531422581121'),
  ('gid://shopify/Product/15531861082497'),
  ('gid://shopify/Product/15531862688129'),
  ('gid://shopify/Product/15533649953153'),
  ('gid://shopify/Product/15533650051457'),
  ('gid://shopify/Product/15533650149761'),
  ('gid://shopify/Product/15533650346369'),
  ('gid://shopify/Product/15533650772353'),
  ('gid://shopify/Product/15533651329409'),
  ('gid://shopify/Product/15533651460481'),
  ('gid://shopify/Product/15533651657089'),
  ('gid://shopify/Product/15533651820929'),
  ('gid://shopify/Product/15533651984769'),
  ('gid://shopify/Product/15533652607361'),
  ('gid://shopify/Product/15534337950081'),
  ('gid://shopify/Product/15534338113921'),
  ('gid://shopify/Product/15534338244993'),
  ('gid://shopify/Product/15534338998657'),
  ('gid://shopify/Product/15539408732545'),
  ('gid://shopify/Product/15539516866945'),
  ('gid://shopify/Product/15539516899713'),
  ('gid://shopify/Product/15539516965249'),
  ('gid://shopify/Product/15539516998017'),
  ('gid://shopify/Product/15539517063553'),
  ('gid://shopify/Product/15539517096321'),
  ('gid://shopify/Product/15539761381761'),
  ('gid://shopify/Product/15546796147073'),
  ('gid://shopify/Product/15546796179841'),
  ('gid://shopify/Product/15546796212609'),
  ('gid://shopify/Product/15546796245377'),
  ('gid://shopify/Product/15546796278145'),
  ('gid://shopify/Product/15546796310913'),
  ('gid://shopify/Product/15546796343681'),
  ('gid://shopify/Product/15547151090049'),
  ('gid://shopify/Product/15547151122817'),
  ('gid://shopify/Product/15547151155585'),
  ('gid://shopify/Product/15547202830721'),
  ('gid://shopify/Product/15547202863489'),
  ('gid://shopify/Product/15547202896257'),
  ('gid://shopify/Product/15547202929025'),
  ('gid://shopify/Product/15547202961793'),
  ('gid://shopify/Product/15547770896769'),
  ('gid://shopify/Product/15547770962305'),
  ('gid://shopify/Product/15547773092225'),
  ('gid://shopify/Product/15547773124993'),
  ('gid://shopify/Product/15547773157761'),
  ('gid://shopify/Product/15547773190529'),
  ('gid://shopify/Product/15551794938241'),
  ('gid://shopify/Product/15551794971009'),
  ('gid://shopify/Product/15551795003777'),
  ('gid://shopify/Product/15551795036545'),
  ('gid://shopify/Product/15551795069313'),
  ('gid://shopify/Product/15551795102081'),
  ('gid://shopify/Product/15551852085633'),
  ('gid://shopify/Product/15551852118401'),
  ('gid://shopify/Product/15551852151169'),
  ('gid://shopify/Product/15551852183937'),
  ('gid://shopify/Product/15551852347777'),
  ('gid://shopify/Product/15551852380545'),
  ('gid://shopify/Product/15560219132289'),
  ('gid://shopify/Product/15560219165057'),
  ('gid://shopify/Product/15560219230593'),
  ('gid://shopify/Product/15561490235777'),
  ('gid://shopify/Product/15561909043585'),
  ('gid://shopify/Product/15561994961281'),
  ('gid://shopify/Product/15562125246849'),
  ('gid://shopify/Product/15564431819137'),
  ('gid://shopify/Product/15564432015745'),
  ('gid://shopify/Product/15564908560769'),
  ('gid://shopify/Product/15564909281665'),
  ('gid://shopify/Product/15564909379969'),
  ('gid://shopify/Product/15564909576577'),
  ('gid://shopify/Product/15567207989633'),
  ('gid://shopify/Product/15567208186241'),
  ('gid://shopify/Product/15567208251777'),
  ('gid://shopify/Product/15567208284545'),
  ('gid://shopify/Product/15567208382849'),
  ('gid://shopify/Product/15567208415617'),
  ('gid://shopify/Product/15567208448385'),
  ('gid://shopify/Product/15567475507585'),
  ('gid://shopify/Product/15567475671425'),
  ('gid://shopify/Product/15567475802497'),
  ('gid://shopify/Product/15567475835265'),
  ('gid://shopify/Product/15567475933569'),
  ('gid://shopify/Product/15567476031873'),
  ('gid://shopify/Product/15567476097409'),
  ('gid://shopify/Product/15567476195713'),
  ('gid://shopify/Product/15567476326785'),
  ('gid://shopify/Product/15567476457857'),
  ('gid://shopify/Product/15567476621697'),
  ('gid://shopify/Product/15567476720001'),
  ('gid://shopify/Product/15567476851073'),
  ('gid://shopify/Product/15567476916609'),
  ('gid://shopify/Product/15567476982145'),
  ('gid://shopify/Product/15567477047681'),
  ('gid://shopify/Product/15578155024769'),
  ('gid://shopify/Product/15578155123073'),
  ('gid://shopify/Product/15578155221377'),
  ('gid://shopify/Product/15578155254145'),
  ('gid://shopify/Product/15578158825857'),
  ('gid://shopify/Product/15578158924161'),
  ('gid://shopify/Product/15578158989697'),
  ('gid://shopify/Product/15578159088001'),
  ('gid://shopify/Product/15578159153537'),
  ('gid://shopify/Product/15578159219073'),
  ('gid://shopify/Product/15616020087169'),
  ('gid://shopify/Product/15616020808065'),
  ('gid://shopify/Product/15616020906369'),
  ('gid://shopify/Product/15616024019329'),
  ('gid://shopify/Product/15616024478081'),
  ('gid://shopify/Product/15616024871297'),
  ('gid://shopify/Product/15616025395585'),
  ('gid://shopify/Product/15616025854337'),
  ('gid://shopify/Product/15616026050945'),
  ('gid://shopify/Product/15616027263361'),
  ('gid://shopify/Product/15616028049793'),
  ('gid://shopify/Product/15616030835073'),
  ('gid://shopify/Product/15616031195521'),
  ('gid://shopify/Product/15616032899457'),
  ('gid://shopify/Product/15616033620353'),
  ('gid://shopify/Product/15616039944577'),
  ('gid://shopify/Product/15616041025921'),
  ('gid://shopify/Product/15616041058689'),
  ('gid://shopify/Product/15616043581825'),
  ('gid://shopify/Product/15616045351297'),
  ('gid://shopify/Product/15616045646209'),
  ('gid://shopify/Product/15616050069889'),
  ('gid://shopify/Product/15616050561409'),
  ('gid://shopify/Product/15616050594177'),
  ('gid://shopify/Product/15616051052929'),
  ('gid://shopify/Product/15616051151233'),
  ('gid://shopify/Product/15616055148929'),
  ('gid://shopify/Product/15616055443841'),
  ('gid://shopify/Product/15616056361345'),
  ('gid://shopify/Product/15616062685569'),
  ('gid://shopify/Product/15629667238273')
) AS verified(product_gid) ON verified.product_gid = c.product_gid;
ALTER POLICY "public read storefront product content"
  ON public.storefront_product_content
  USING (EXISTS (
    SELECT 1 FROM private.storefront_product_publications AS publication
    WHERE publication.product_gid = storefront_product_content.product_gid
  ));
DO $policy_check$
DECLARE approved bigint;
DECLARE total bigint;
BEGIN
  SELECT count(*) INTO approved FROM private.storefront_product_publications;
  SELECT count(*) INTO total FROM public.storefront_product_content;
  IF approved <> 198 OR total <> 234 THEN
    RAISE EXCEPTION 'Product population changed; recheck current Shopify publication before applying';
  END IF;
  EXECUTE 'SET LOCAL ROLE anon';
  IF (SELECT count(*) FROM public.storefront_product_content) <> approved THEN
    RAISE EXCEPTION 'Anonymous product allowlist does not match verified rows';
  END IF;
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF (SELECT count(*) FROM public.storefront_product_content) <> approved THEN
    RAISE EXCEPTION 'Authenticated product allowlist does not match verified rows';
  END IF;
  EXECUTE 'SET LOCAL ROLE service_role';
  IF (SELECT count(*) FROM public.storefront_product_content) <> total THEN
    RAISE EXCEPTION 'Backend product access changed';
  END IF;
  EXECUTE 'RESET ROLE';
END
$policy_check$;
COMMIT;
