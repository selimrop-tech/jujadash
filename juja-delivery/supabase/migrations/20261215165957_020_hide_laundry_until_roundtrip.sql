-- Keep laundry hidden until the dedicated pickup, processing and return workflow is implemented and tested.
update public.merchant_categories
set is_active = false
where slug = 'laundry';
