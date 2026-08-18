import React from 'react'

const UserProfile = ({name, role}) => {
  
  return (
    <div className="p-3 border rounded bg-light">
      <h5 className="text-primary">{name}</h5>
      <p className="mb-1 text-muted">{role}</p>
      {/* PASO DESAFÍO: Aquí agregarás un botón y un texto descriptivo */}
      <button className="btn btn-sm btn-primary mt-2">Ver Perfil</button>
      <p className="mt-2">Aprendiendooo...</p>
      
    </div>
  )
}

export default UserProfile
