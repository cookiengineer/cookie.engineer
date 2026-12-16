
export const GetTransform = (entity, angle) => {

	let heading = typeof angle === "number" ? angle : (typeof entity.angle === "number" ? entity.angle : 0);
	let z       = typeof entity.position.z === "number" ? entity.position.z : 0;

	return {
		position: {
			x: entity.position.x,
			y: entity.position.y,
			z: z
		},
		angle: heading
	};

};
