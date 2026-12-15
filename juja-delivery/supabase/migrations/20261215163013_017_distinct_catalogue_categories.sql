-- JujaDash 017: keep catalogue categories distinct and aligned with customer browsing
update public.merchant_categories
set is_active = false
where slug = 'dairy-breakfast';
