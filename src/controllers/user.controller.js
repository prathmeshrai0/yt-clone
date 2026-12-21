import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const registerUser = asyncHandler(async (req, res) => {

    // steps to register user
    // get details from frontend
    // validation
    // check if user already exits : username , email
    // check for images , check for avatar (basically check all required fields are present or not)
    // upload images to cloudinary , avatar checking is important because its mandatory 
    // create user object then  create entry in db 
    // check for response that user is created or not 
    // get the response and remove hashed password and refresh token from it 
    //  return response sucess / failure 


    const { fullName, email, password, username } = req.body;

    if ([fullName, email, password, username].some((field) => field?.trim() === "")) {
        throw new ApiError(400, "All fields are mandatory")
    }

    const existedUser = User.findOne({
        $or: [{ username }, { email }]
    })

    if (existedUser) throw new ApiError(409, "User with email/username already exists")

    console.log(req.files);

    const avatarLocalPath = req.files?.avatar[0]?.path;
    const coverImageLocalPath = req.files?.coverImage[0]?.path;

    if (!avatarLocalPath) throw new ApiError(400, "Avatar file is required")

    const avatar = await uploadOnCloudinary(avatarLocalPath)
    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if(!avatar) throw new ApiError(400, "Avatar file is required")

    const user = await User.create({
        fullName,
        avatar:avatar.url,
        coverImage : coverImage?.url || "",
        email,
        password,
        username:username.toLowerCase()
    })

    const createdUser = await User.findById(user?._id).select("-password -refreshToken")
    
    if(!createdUser)throw new ApiError(500,"Something went wrong while registering the user");

    return res.status(201).json(
        new ApiResponse(201,createdUser,"User registered Successfully")
    )


})

export { registerUser }