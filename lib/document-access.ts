/** Who may see and change a Document. Pure rules, no session or database access. */

type Viewer = { id: string; role: string }
type AccessFields = { uploadedById: string | null; deletionStatus: string; deletedAt: Date | null }

/** Documents that are part of the Archive: not pending deletion and not deleted. */
export const ACTIVE_DOCUMENT = { deletedAt: null, deletionStatus: "active" }

export function isDocumentOwner(user: Viewer, doc: Pick<AccessFields, "uploadedById">): boolean {
  return doc.uploadedById !== null && doc.uploadedById === user.id
}

/** Active documents are visible to all staff; a pending one only to its owner and Admins; a deleted one only to Admins. */
export function canViewDocument(user: Viewer, doc: AccessFields): boolean {
  if (user.role === "admin") return true
  if (doc.deletionStatus === "active" && doc.deletedAt === null) return true
  return doc.deletionStatus === "pending_deletion" && isDocumentOwner(user, doc)
}
