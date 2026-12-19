export const ORDER_STATUSES = [
  'Pending',
  'Stitching',
  'Quality Check',
  'Completed',
  'Delivered',
  'Cancelled',
]

export const DRESS_TYPES = ['Blouse', 'Kurti', 'Lehenga', 'Saree', 'Dress', 'Other']

export const DESIGN_CATEGORIES = ['Blouse', 'Kurti', 'Lehenga', 'Saree', 'Dress', 'Other']

export const FABRIC_CATEGORIES = [
  'Silk',
  'Cotton',
  'Georgette',
  'Chiffon',
  'Organza',
  'Velvet',
  'Brocade',
  'Linen',
  'Lining',
  'Lace & Trim',
  'Other',
]

export const INVENTORY_UNITS = [
  { value: 'meter', label: 'Meter' },
  { value: 'yard', label: 'Yard' },
  { value: 'piece', label: 'Piece' },
  { value: 'roll', label: 'Roll' },
  { value: 'spool', label: 'Spool' },
  { value: 'kg', label: 'Kilogram' },
]

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Other']

export const PAYMENT_TYPES = [
  { value: 'Advance', label: 'Advance' },
  { value: 'Installment', label: 'Installment' },
  { value: 'Final', label: 'Final Settlement' },
  { value: 'Other', label: 'Other' },
]

export const MEASUREMENT_FIELDS = [
  { key: 'bust', label: 'Bust / Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hip', label: 'Hip' },
  { key: 'shoulder', label: 'Shoulder' },
  { key: 'sleeve_length', label: 'Sleeve Length' },
  { key: 'armhole', label: 'Armhole' },
  { key: 'neck_front', label: 'Front Neck Depth' },
  { key: 'neck_back', label: 'Back Neck Depth' },
  { key: 'garment_length', label: 'Garment / Top Length' },
  { key: 'bottom_length', label: 'Bottom / Skirt Length' },
  { key: 'thigh', label: 'Thigh' },
  { key: 'ankle', label: 'Ankle / Mori' },
]

export const MEASUREMENT_FIELDS_BY_TYPE = {
  Blouse: ['bust', 'waist', 'shoulder', 'sleeve_length', 'armhole', 'neck_front', 'neck_back', 'garment_length'],
  Kurti: ['bust', 'waist', 'hip', 'shoulder', 'sleeve_length', 'armhole', 'neck_front', 'neck_back', 'garment_length'],
  Lehenga: ['bust', 'waist', 'hip', 'shoulder', 'sleeve_length', 'garment_length', 'bottom_length'],
  Saree: ['bust', 'waist', 'hip', 'shoulder', 'sleeve_length', 'garment_length'],
  Dress: ['bust', 'waist', 'hip', 'shoulder', 'sleeve_length', 'armhole', 'neck_front', 'neck_back', 'garment_length', 'bottom_length'],
  Other: MEASUREMENT_FIELDS.map((f) => f.key),
}
