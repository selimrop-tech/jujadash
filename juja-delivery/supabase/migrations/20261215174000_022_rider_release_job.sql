-- Let a rider return an accepted-but-not-picked-up job to the shared pool.
create or replace function public.rider_release_job(p_assignment_id uuid,p_reason text)
returns text
language plpgsql security definer set search_path=''
as $$
declare
 uid uuid := (select auth.uid());
 a public.delivery_assignments%rowtype;
 o public.orders%rowtype;
 rq public.delivery_requests%rowtype;
begin
 if uid is null then raise exception 'sign in required' using errcode='42501'; end if;
 if char_length(trim(coalesce(p_reason,'')))<3 then raise exception 'give a short reason for releasing this delivery'; end if;

 select * into a from public.delivery_assignments
 where id=p_assignment_id and rider_id=uid for update;
 if not found or a.status<>'accepted' then
  raise exception 'only an accepted delivery that has not been picked up can be released';
 end if;

 if a.order_id is not null then
  select * into o from public.orders where id=a.order_id for update;
  if not found or o.status<>'ready' or o.rider_id<>uid then
   raise exception 'this order can no longer be released';
  end if;
  update public.delivery_assignments set status='declined',responded_at=now() where id=a.id;
  update public.orders set rider_id=null,rider_payable_kes=0 where id=o.id;
  insert into public.order_status_history(order_id,from_status,to_status,actor_id,note)
   values(o.id,o.status,o.status,uid,'Rider released delivery: '||left(trim(p_reason),250));
  perform private.notify(o.customer_id,'Finding another rider for '||o.order_no,
   'The previous rider released the delivery. It is available to another rider now.','/orders');
 else
  select * into rq from public.delivery_requests where id=a.request_id for update;
  if not found or rq.status<>'accepted' or rq.rider_id<>uid then
   raise exception 'this parcel delivery can no longer be released';
  end if;
  update public.delivery_assignments set status='declined',responded_at=now() where id=a.id;
  update public.delivery_requests set status='requested',rider_id=null,rider_payable_kes=0 where id=rq.id;
  insert into public.delivery_request_history(request_id,from_status,to_status,actor_id,note)
   values(rq.id,'accepted','requested',uid,'Rider released delivery: '||left(trim(p_reason),250));
  if rq.customer_id is not null then
   perform private.notify(rq.customer_id,'Finding another rider for '||rq.tracking_ref,
    'The previous rider released the delivery. It is available to another rider now.','/send');
  end if;
 end if;
 return 'released';
end
$$;
revoke all on function public.rider_release_job(uuid,text) from public;
grant execute on function public.rider_release_job(uuid,text) to authenticated;
