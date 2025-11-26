import mongoose, { Document, Schema } from "mongoose"; 


export interface IReview extends Document {
    requestId: string; 
    technicianId: string; 
    clientId: string; 
    rating: number; 
    comment: string; 
    // ...
}

//Función para calcular y actualizar el rating promedio
const calcAverageRatings = async function (this: any, technicianId: string): Promise<void> {
  
  const stats = await this.aggregate([
    { $match: { technicianId: technicianId } },
    {
      $group: {
        _id: '$technicianId',
        avgRating: { $avg: '$rating' } 
      }
    }
  ]);

  const TechnicianModel = mongoose.model('technician'); 

  if (stats.length > 0) {
    // Actualiza el campo 'rating' del técnico con el nuevo promedio
    await TechnicianModel.findOneAndUpdate({ _id: technicianId }, {
      rating: stats[0].avgRating,
    });
  } else {
    await TechnicianModel.findOneAndUpdate({ _id: technicianId }, {
      rating: 0,
    });
  }
};

// DEFINICIÓN DEL ESQUEMA
const ReviewSchema: Schema<IReview & Document> = new Schema(
  {
    requestId: {
      type: String,
      ref: 'Request',
      required: [true, 'La reseña debe estar vinculada a una solicitud de servicio.'],
      unique: true, 
    },

    technicianId: {
      type: String,
      ref: 'technician', 
      required: [true, 'Debe especificar el técnico calificado.'],
      index: true, 
    },

    clientId: {
      type: String,
      ref: 'User', 
      required: [true, 'Debe especificar el cliente que realiza la reseña.'],
    },

    rating: {
      type: Number,
      required: [true, 'Debe ingresar una calificación (1 a 5).'],
      min: [1, 'La calificación mínima es 1.0.'],
      max: [5, 'La calificación máxima es 5.0.'],
    },

    comment: {
      type: String,
      trim: true,
      required: [true, 'El comentario de la reseña no puede estar vacío.'],
      maxlength: [500, 'El comentario no puede exceder los 500 caracteres.'],
    },
  },
  {
    timestamps: true, 
  }
);

ReviewSchema.statics.calcAverageRatings = calcAverageRatings;

ReviewSchema.post<IReview>('save', async function () {
    await (this.constructor as any).calcAverageRatings(this.technicianId);
});

const Review = mongoose.model<IReview & Document>('Review', ReviewSchema);
export default Review;