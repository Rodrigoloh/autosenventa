import Link from "next/link";
import { createCommentAction, deleteCommentAction, editCommentAction, reportCommentAction, voteCommentAction } from "@/app/autos/[slug]/comment-actions";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { controlClass } from "@/components/ui/field";
import { focusRing } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

export type PublicComment = { id:string;parent_id:string|null;can_edit:boolean;can_delete:boolean;body:string;status:string;created_at:string;updated_at:string;author_username:string|null;is_seller:boolean;vote_count:number;viewer_voted:boolean };

// Solo estilo Cromo. La lógica, las acciones y los textos de los formularios no cambian (Fase 3).
const action = cn("min-h-11 rounded-full px-1 text-arena decoration-1 underline-offset-6 hover:text-hueso hover:underline", focusRing);
const summary = cn(action, "inline-flex cursor-pointer items-center list-none [&::-webkit-details-marker]:hidden");
const inlineForm = "mt-2 flex w-full max-w-full gap-2";
const smallControl = cn(controlClass, "flex-1");

export function ListingComments({listingId,comments,signedIn}:{listingId:string;comments:PublicComment[];signedIn:boolean}){
  const roots=comments.filter(c=>!c.parent_id);
  const count=comments.filter(c=>c.status==="published").length;
  return <section className="scroll-mt-6" id="comentarios" aria-labelledby="comentarios-titulo">
    <div className="flex items-baseline justify-between gap-4 border-b border-hueso pb-3">
      <h2 id="comentarios-titulo" className="titulo text-titulo-s">Comentarios</h2>
      <span className="etiqueta text-dato text-arena">{count} <span className="sr-only">{count===1?"comentario publicado":"comentarios publicados"}</span></span>
    </div>
    {signedIn?<form action={createCommentAction.bind(null,listingId,null)} className="mt-6">
      <label className="sr-only" htmlFor="new-comment">Agregar comentario</label>
      <textarea id="new-comment" name="body" required maxLength={2000} placeholder="Pregunta o aporta información sobre este auto…" className={cn(controlClass,"min-h-28 resize-y")}/>
      <button className={cn(buttonVariants(),"mt-3")}>Publicar comentario</button>
    </form>:<p className="mt-6 text-arena"><Link href={`/login?next=%2Fautos%2F${listingId}%23comentarios`} className={cn("text-hueso underline decoration-acento decoration-1 underline-offset-6",focusRing)}>Ingresa</Link> para participar en la conversación.</p>}
    <div className="mt-8 grid gap-7">{roots.length?roots.map(c=><CommentNode key={c.id} comment={c} all={comments} listingId={listingId} signedIn={signedIn} depth={0}/>):<p className="text-arena">Todavía no hay comentarios.</p>}</div>
  </section>;
}

function CommentNode({comment,all,listingId,signedIn,depth}:{comment:PublicComment;all:PublicComment[];listingId:string;signedIn:boolean;depth:number}){
  const replies=all.filter(c=>c.parent_id===comment.id); const removed=comment.status!=="published";
  const author=comment.author_username??"usuario";
  return <article className={depth && depth<=3?"border-l border-linea-fuerte pl-4":""} style={{marginLeft:`${depth<=3?0.5:0}rem`}}>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <strong className="font-medium text-hueso">@{author}</strong>
      {comment.is_seller?<Badge className="px-2.5 py-0.5">Vendedor</Badge>:null}
      <time dateTime={comment.created_at} className="etiqueta text-meta text-tabaco">{new Intl.DateTimeFormat("es-MX",{dateStyle:"medium"}).format(new Date(comment.created_at))}</time>
      {comment.updated_at!==comment.created_at&&!removed?<span className="text-nota text-tabaco">editado</span>:null}
    </div>
    <p className={cn("mt-2 max-w-[65ch] whitespace-pre-wrap",removed?"italic text-tabaco":"text-arena")}>{comment.body}</p>
    {!removed?<div className="mt-1 flex flex-wrap items-start gap-x-4 text-nota">
      {signedIn?<form action={voteCommentAction.bind(null,listingId,comment.id)}><button aria-label={`Votar comentario de ${author}`} aria-pressed={comment.viewer_voted} className={cn(action,"tabular-nums",comment.viewer_voted&&"text-hueso")}>↑ {comment.vote_count}</button></form>:<span className="inline-flex min-h-11 items-center tabular-nums text-arena">↑ {comment.vote_count}</span>}
      {signedIn?<details><summary className={summary}>Responder</summary><form action={createCommentAction.bind(null,listingId,comment.id)} className={inlineForm}><input name="body" required maxLength={2000} aria-label={`Respuesta a ${author}`} className={smallControl}/><button className={buttonVariants({variant:"secondary"})}>Enviar</button></form></details>:null}
      {comment.can_edit?<><details><summary className={summary}>Editar</summary><form action={editCommentAction.bind(null,listingId,comment.id)} className={inlineForm}><input name="body" defaultValue={comment.body} required maxLength={2000} aria-label="Editar comentario" className={smallControl}/><button className={buttonVariants({variant:"secondary"})}>Guardar</button></form></details><form action={deleteCommentAction.bind(null,listingId,comment.id)}><button className={cn(action,"hover:text-peligro")}>Eliminar</button></form></>:null}
      {signedIn&&!comment.can_edit?<details><summary className={summary}>Denunciar</summary><form action={reportCommentAction.bind(null,listingId,comment.id)} className="mt-2 grid w-full max-w-sm gap-2"><select name="reason" aria-label="Motivo de la denuncia" className={cn(controlClass)}><option value="spam">Spam</option><option value="harassment">Acoso</option><option value="false_information">Información falsa</option><option value="personal_information">Información personal</option><option value="inappropriate">Inapropiado</option><option value="other">Otro</option></select><input name="details" maxLength={1000} placeholder="Detalle opcional" aria-label="Detalle opcional" className={cn(controlClass)}/><button className={cn(buttonVariants({variant:"secondary"}),"justify-self-start")}>Enviar denuncia</button></form></details>:null}
    </div>:null}
    {replies.length?<div className="mt-5 grid gap-5">{replies.map(r=><CommentNode key={r.id} comment={r} all={all} listingId={listingId} signedIn={signedIn} depth={depth+1}/>)}</div>:null}
  </article>;
}
